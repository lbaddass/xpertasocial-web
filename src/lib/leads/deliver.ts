// Solo servidor: lo importa únicamente src/app/api/leads/route.ts.
import type { LeadInput } from "./schema";
import { evaluateDelivery, safeDeliveryErrorCode } from "./policy";
import { site } from "@/config/site";

/**
 * Entrega de leads. Regla: ningún lead se pierde en silencio.
 *
 * Destinos, en orden (cada uno opcional, activado por variables de entorno):
 *  1. CRM: HubSpot (HUBSPOT_PRIVATE_APP_TOKEN) y/o webhook genérico (LEAD_WEBHOOK_URL).
 *  2. Respaldo: Cloudflare R2 (R2_* ya usado por el panel interno) en `leads/AAAA-MM-DD/<id>.json`.
 *  3. Notificación por correo vía Resend (RESEND_API_KEY + LEAD_NOTIFY_EMAIL + LEAD_FROM_EMAIL).
 *  4. Modo log de desarrollo (metadatos sin payload, no es almacenamiento durable).
 *
 * Éxito = al menos un destino durable (CRM, webhook o R2) confirmó. Si ninguno confirmó, la API
 * responde 503 y el formulario conserva los campos y ofrece WhatsApp.
 */

export interface StoredLead extends LeadInput {
  id: string;
  folio: string;
  receivedAt: string;
  userAgent?: string;
}

export interface DeliveryReport {
  delivered: boolean;
  durable: string[];
  failed: string[];
  notified: boolean;
}

type Attempt = { name: string; durable: boolean; run: () => Promise<void> };

const TIMEOUT_MS = 8000;

async function postJson(url: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return res;
}

function leadSummary(lead: StoredLead): string {
  const t = Object.entries(lead.tracking)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  return [
    `Nombre: ${lead.name}`,
    `Empresa: ${lead.company}`,
    `Sector: ${lead.sector}`,
    `Sitio actual: ${lead.website || "—"}`,
    `Solución: ${lead.solution}`,
    `Inversión: ${lead.investment}`,
    `Fecha deseada: ${lead.timeline}`,
    `¿Decide?: ${lead.decisionMaker}`,
    `Correo: ${lead.email}`,
    `Teléfono/WhatsApp: ${lead.phone}`,
    `Recibido: ${lead.receivedAt} (id ${lead.id})`,
    t ? `\nAtribución:\n${t}` : "",
  ].join("\n");
}

function hubspotAttempt(token: string, lead: StoredLead): Attempt {
  return {
    name: "hubspot",
    durable: true,
    run: async () => {
      const [firstname, ...rest] = lead.name.split(" ");
      const res = await postJson(
        "https://api.hubapi.com/crm/v3/objects/contacts",
        {
          properties: {
            email: lead.email,
            firstname,
            lastname: rest.join(" "),
            phone: lead.phone,
            company: lead.company,
            website: lead.website,
            hs_lead_status: "NEW",
          },
        },
        { authorization: `Bearer ${token}` },
      );
      // 409 = el contacto ya existe: el CRM ya lo tiene; los detalles viajan por R2 y correo.
      if (!res.ok && res.status !== 409) throw new Error(`HubSpot ${res.status}`);
    },
  };
}

function webhookAttempt(url: string, lead: StoredLead): Attempt {
  return {
    name: "webhook",
    durable: true,
    run: async () => {
      const res = await postJson(url, { type: "lead", lead });
      if (!res.ok) throw new Error(`Webhook ${res.status}`);
    },
  };
}

function r2Attempt(lead: StoredLead): Attempt {
  return {
    name: "r2",
    durable: true,
    run: async () => {
      const { uploadFile } = await import("@/lib/r2");
      const day = lead.receivedAt.slice(0, 10);
      await uploadFile(`leads/${day}/${lead.id}.json`, JSON.stringify(lead, null, 2), "application/json");
    },
  };
}

function logAttempt(lead: StoredLead): Attempt {
  return {
    name: "log",
    durable: false,
    run: async () => {
      console.info("[lead_log_mode]", JSON.stringify({ folio: lead.folio, destination: "log" }));
    },
  };
}

async function sendEmail(lead: StoredLead, report: DeliveryReport): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const to = (process.env.LEAD_NOTIFY_EMAIL || process.env.LEADS_TO_EMAIL || site.email || "")
    .split(",").map((email) => email.trim()).filter(Boolean);
  const from = process.env.LEAD_FROM_EMAIL || process.env.LEADS_FROM_EMAIL;
  if (!key || to.length === 0 || !from) return false;
  const status = report.failed.length
    ? `⚠️ Falló: ${report.failed.join(", ")}. Guardado en: ${report.durable.join(", ") || "ningún destino"}.`
    : `Guardado en: ${report.durable.join(", ")}.`;
  try {
    const res = await postJson(
      "https://api.resend.com/emails",
      {
        from,
        to,
        reply_to: lead.email,
        subject: `Nuevo lead: ${lead.company} — ${lead.solution}`,
        text: `${status}\n\n${leadSummary(lead)}`,
      },
      { authorization: `Bearer ${key}` },
    );
    return res.ok;
  } catch {
    return false;
  }
}

function r2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME,
  );
}

export function logDestinationEnabled(): boolean {
  return process.env.LEAD_DESTINATION === "log";
}

export async function deliverLead(lead: StoredLead): Promise<DeliveryReport> {
  const attempts: Attempt[] = [];
  if (process.env.HUBSPOT_PRIVATE_APP_TOKEN) attempts.push(hubspotAttempt(process.env.HUBSPOT_PRIVATE_APP_TOKEN, lead));
  if (process.env.LEAD_WEBHOOK_URL) attempts.push(webhookAttempt(process.env.LEAD_WEBHOOK_URL, lead));
  if (r2Configured()) attempts.push(r2Attempt(lead));
  if (logDestinationEnabled()) attempts.push(logAttempt(lead));

  const results = await Promise.allSettled(attempts.map((a) => a.run()));
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error("[lead_delivery]", JSON.stringify({
        folio: lead.folio,
        destination: attempts[index].name,
        error_code: safeDeliveryErrorCode(result.reason),
      }));
    }
  });
  const partial = evaluateDelivery(
    results.map((result, index) => ({
      name: attempts[index].name,
      durable: attempts[index].durable,
      status: result.status,
    })),
    false,
    { production: process.env.NODE_ENV === "production", logMode: process.env.LEAD_DESTINATION === "log" },
  );
  const report: DeliveryReport = { ...partial, notified: false };
  report.notified = await sendEmail(lead, report);
  report.delivered ||= report.notified;

  if (!report.delivered) {
    console.error("[lead_delivery]", JSON.stringify({
      folio: lead.folio,
      destination: "all",
      error_code: "delivery_unconfirmed",
    }));
  }
  return report;
}
