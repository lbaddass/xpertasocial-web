import { attributionRows, leadSummaryRows } from "./summary";
import type { LeadRecord } from "./types";

const BASE = "https://api.hubapi.com";
const NOTE_TO_CONTACT = 202; // associationTypeId definido por HubSpot (nota → contacto)

type HsResponse = { ok: boolean; status: number; json: unknown; text: string };

async function call(path: string, method: string, body: unknown): Promise<HsResponse> {
  const token = process.env.HUBSPOT_PRIVATE_APP_TOKEN;
  if (!token) throw new Error("HUBSPOT_PRIVATE_APP_TOKEN no configurado");
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* respuesta no JSON */
  }
  return { ok: res.ok, status: res.status, json, text };
}

function compact(o: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== ""),
  ) as Record<string, string>;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function noteHtml(lead: LeadRecord): string {
  const rows = leadSummaryRows(lead)
    .map(([k, v]) => `<strong>${esc(k)}:</strong> ${esc(v)}`)
    .join("<br>");
  const attr = attributionRows(lead)
    .map(([k, v]) => `${esc(k)}: ${esc(v)}`)
    .join("<br>");
  return `<p><strong>Solicitud de diagnóstico desde xpertasocial.com</strong></p><p>${rows}</p>${
    attr ? `<p><em>Origen</em><br>${attr}</p>` : ""
  }`;
}

/**
 * Crea el contacto (o actualiza uno existente por correo) y le asocia una nota
 * con el detalle de la solicitud. Solo usa propiedades estándar de HubSpot,
 * así que no necesitas crear propiedades personalizadas.
 */
export async function upsertHubSpotLead(
  lead: LeadRecord,
): Promise<{ contactId: string; created: boolean }> {
  const [firstname, ...rest] = lead.nombre.split(/\s+/);
  const base = compact({
    email: lead.email,
    firstname,
    lastname: rest.join(" "),
    company: lead.empresa,
    phone: lead.telefonoE164,
    website: lead.sitio,
  });

  const create = await call("/crm/v3/objects/contacts", "POST", {
    properties: { ...base, lifecyclestage: "lead", hs_lead_status: "NEW" },
  });

  let contactId: string;
  let created = true;

  if (create.ok) {
    const created = create.json as { id?: unknown } | null;
    if (!created || typeof created.id !== "string") throw new Error(`HubSpot ${create.status}`);
    contactId = created.id;
  } else if (create.status === 409) {
    // El contacto ya existe: HubSpot devuelve su ID en el mensaje.
    const conflict = create.json as { message?: unknown } | null;
    const message = typeof conflict?.message === "string" ? conflict.message : create.text;
    const match = /Existing ID:\s*(\d+)/.exec(message);
    if (!match) throw new Error(`HubSpot 409 sin ID: ${create.text.slice(0, 300)}`);
    contactId = match[1];
    created = false;
    // No tocamos lifecyclestage para no degradar a clientes existentes.
    const update = await call(`/crm/v3/objects/contacts/${contactId}`, "PATCH", {
      properties: compact({ company: lead.empresa, phone: lead.telefonoE164, website: lead.sitio }),
    });
    if (!update.ok) console.warn("[lead_delivery]", JSON.stringify({
      folio: lead.folio,
      destination: "hubspot_contact_update",
      error_code: `http_${update.status}`,
    }));
  } else {
    throw new Error(`HubSpot ${create.status}: ${create.text.slice(0, 500)}`);
  }

  const note = await call("/crm/v3/objects/notes", "POST", {
    properties: { hs_timestamp: lead.createdAt, hs_note_body: noteHtml(lead) },
    associations: [
      {
        to: { id: contactId },
        types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: NOTE_TO_CONTACT }],
      },
    ],
  });
  if (!note.ok) console.warn("[lead_delivery]", JSON.stringify({
    folio: lead.folio,
    destination: "hubspot_note",
    error_code: `http_${note.status}`,
  }));

  return { contactId, created };
}

const DETAILS_MARKER = /XS_DETAILS_V1\|([a-f0-9]{64})\|(\d{13})/;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeHexEqual(left: string, right: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(left) || !/^[a-f0-9]{64}$/.test(right)) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

/** Conserva el hash del permiso temporal en HubSpot; el valor claro vuelve al navegador. */
export async function createDetailsCapability(input: {
  contactId: string;
  token: string;
  lead: LeadRecord;
}): Promise<string> {
  const tokenHash = await sha256Hex(input.token);
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const note = await call("/crm/v3/objects/notes", "POST", {
    properties: {
      hs_timestamp: new Date().toISOString(),
      hs_note_body: `<p>Permiso temporal de detalles para ${esc(input.lead.folio)}.</p><p>XS_DETAILS_V1|${tokenHash}|${expiresAt}</p>`,
    },
    associations: [{
      to: { id: input.contactId },
      types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: NOTE_TO_CONTACT }],
    }],
  });
  if (!note.ok) throw new Error(`HubSpot note ${note.status}`);
  const result = note.json as { id?: unknown } | null;
  if (typeof result?.id !== "string") throw new Error("HubSpot note sin ID");
  return result.id;
}

/** Valida la capacidad temporal guardada en HubSpot y anexa los detalles al mismo lead. */
export async function attachHubSpotLeadDetails(input: {
  noteId: string;
  token: string;
  details: { sitio: string; mensaje: string; presupuesto: string; urgencia: string };
}): Promise<void> {
  if (!/^\d{1,30}$/.test(input.noteId)) throw new Error("Capacidad inválida");
  const auth = { Authorization: `Bearer ${process.env.HUBSPOT_PRIVATE_APP_TOKEN ?? ""}` };
  const fetched = await fetch(`${BASE}/crm/v3/objects/notes/${input.noteId}?properties=hs_note_body`, { headers: auth, cache: "no-store" });
  if (!fetched.ok) throw new Error(`HubSpot note ${fetched.status}`);
  const data = (await fetched.json()) as { properties?: { hs_note_body?: unknown } };
  const body = typeof data.properties?.hs_note_body === "string" ? data.properties.hs_note_body : "";
  const match = DETAILS_MARKER.exec(body);
  if (!match || Number(match[2]) < Date.now()) throw new Error("Capacidad inválida o vencida");
  const actual = await sha256Hex(input.token);
  if (!constantTimeHexEqual(actual, match[1])) throw new Error("Capacidad inválida");

  const rows = [
    ["Sitio actual", input.details.sitio],
    ["Inversión aproximada", input.details.presupuesto],
    ["Cuándo empezar", input.details.urgencia],
    ["Detalles", input.details.mensaje],
  ].filter(([, value]) => value);
  const extra = rows.map(([label, value]) => `<strong>${esc(label)}:</strong> ${esc(value)}<br>`).join("");
  const consumedBody = body.replace(DETAILS_MARKER, "XS_DETAILS_USED");
  const updated = await fetch(`${BASE}/crm/v3/objects/notes/${input.noteId}`, {
    method: "PATCH",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ properties: { hs_note_body: `${consumedBody}<p><strong>Detalles adicionales</strong><br>${extra}</p>` } }),
    cache: "no-store",
  });
  if (!updated.ok) throw new Error(`HubSpot note ${updated.status}`);
}
