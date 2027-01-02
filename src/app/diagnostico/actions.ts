"use server";

import { cookies, headers } from "next/headers";
import { sendLeadEmails } from "@/lib/contact/email";
import { attachHubSpotLeadDetails, createDetailsCapability, upsertHubSpotLead } from "@/lib/contact/hubspot";
import { sendMetaLead } from "@/lib/contact/meta-capi";
import { toE164 } from "@/lib/contact/phone";
import { checkRateLimit } from "@/lib/contact/rate-limit";
import { attributionSchema, collectFieldErrors, leadDetailsSchema, leadSchema } from "@/lib/contact/schema";
import { verifyTurnstile } from "@/lib/contact/turnstile";
import type { LeadRecord } from "@/lib/contact/types";
import { leadWhatsappUrl } from "@/lib/contact/whatsapp";
import { CONSENT_COOKIE, parseConsent } from "@/lib/marketing-consent";
import { safeDeliveryErrorCode, sanitizeReferrer } from "@/lib/leads/policy";

export type SubmitLeadResult =
  | { ok: true; delivered: true; leadId: string; folio: string; whatsappUrl: string; detailsCapability?: { noteId: string; token: string } }
  | { ok: true; delivered: false }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; whatsappUrl?: string };

export type SaveLeadDetailsResult = { ok: true } | { ok: false; error: string };

function randomCapabilityToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

export async function saveLeadDetails(input: unknown, capability: unknown): Promise<SaveLeadDetailsResult> {
  const requestHeaders = await headers();
  const ip = requestHeaders.get("cf-connecting-ip") ?? requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (!(await checkRateLimit(`${ip}:details`))) {
    return { ok: false, error: "Espera unos minutos antes de volver a guardar los detalles." };
  }
  const parsed = leadDetailsSchema.safeParse(input);
  const value = capability as { noteId?: unknown; token?: unknown } | null;
  const noteId = typeof value?.noteId === "string" ? value.noteId : "";
  const token = typeof value?.token === "string" ? value.token : "";
  if (!parsed.success || !/^\d{1,30}$/.test(noteId) || !/^[a-f0-9]{64}$/.test(token)) {
    return { ok: false, error: "No pudimos validar el acceso a esos detalles. Puedes continuar por WhatsApp." };
  }
  try {
    await attachHubSpotLeadDetails({ noteId, token, details: parsed.data });
    return { ok: true };
  } catch {
    return { ok: false, error: "No se guardaron los detalles. Puedes continuar por WhatsApp." };
  }
}

export async function submitLead(
  input: unknown,
  turnstileToken: string,
  attribution: unknown,
): Promise<SubmitLeadResult> {
  const h = await headers();
  const c = await cookies();
  const ip =
    h.get("cf-connecting-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    undefined;

  if (!(await checkRateLimit(ip ?? "anon"))) {
    return {
      ok: false,
      error:
        "Recibimos varias solicitudes desde tu conexión. Espera unos minutos o escríbenos por WhatsApp.",
    };
  }

  const parsed = leadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisa los campos marcados.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }
  const data = parsed.data;

  // Honeypot: respondemos "éxito" al bot sin registrar nada.
  if (data.website) {
    return { ok: true, delivered: false };
  }

  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return {
      ok: false,
      error: "No pudimos verificar que eres una persona. Recarga la página e intenta de nuevo.",
    };
  }

  const id = crypto.randomUUID();
  const folio = `XS-${id.slice(0, 6).toUpperCase()}`;
  const { website, consentimiento, ...rest } = data;
  void website;
  void consentimiento;

  const lead: LeadRecord = {
    ...rest,
    id,
    folio,
    createdAt: new Date().toISOString(),
    telefonoE164: toE164(data.telefono),
    attribution: (() => {
      const parsedAttribution = attributionSchema.safeParse(attribution).data ?? {};
      return { ...parsedAttribution, referrer: sanitizeReferrer(parsedAttribution.referrer) };
    })(),
    pageUrl: sanitizeReferrer(h.get("referer")),
    ip,
    userAgent: h.get("user-agent") ?? undefined,
  };

  const whatsappUrl = leadWhatsappUrl(lead, folio);

  const [crm, mail] = await Promise.allSettled([
    upsertHubSpotLead(lead),
    sendLeadEmails(lead),
  ]);

  if (crm.status === "rejected") {
    console.error("[lead_delivery]", JSON.stringify({ folio, destination: "hubspot", error_code: safeDeliveryErrorCode(crm.reason) }));
  }
  if (mail.status === "rejected") {
    console.error("[lead_delivery]", JSON.stringify({ folio, destination: "resend", error_code: safeDeliveryErrorCode(mail.reason) }));
  }

  // El lead cuenta como registrado si quedó en el CRM o llegó el aviso por correo.
  if (crm.status === "rejected" && mail.status === "rejected") {
    console.error("[lead_delivery]", JSON.stringify({ folio, destination: "all", error_code: "delivery_unconfirmed" }));
    return {
      ok: false,
      error:
        "No pudimos registrar tu solicitud en este momento. Envíala por WhatsApp y te respondemos igual.",
      whatsappUrl,
    };
  }

  // Solo se comunica una conversión después de registrar el lead y con permiso de publicidad.
  if (process.env.NEXT_PUBLIC_TRACKING_ENABLED !== "false" && parseConsent(c.get(CONSENT_COOKIE)?.value).marketing) {
    try {
      await sendMetaLead({ lead, fbp: c.get("_fbp")?.value, fbc: c.get("_fbc")?.value });
    } catch {
      console.error("[lead_delivery]", JSON.stringify({ folio, destination: "meta_capi", error_code: "provider_error" }));
    }
  }

  let detailsCapability: { noteId: string; token: string } | undefined;
  if (crm.status === "fulfilled") {
    const capabilityToken = randomCapabilityToken();
    try {
      const noteId = await createDetailsCapability({ contactId: crm.value.contactId, token: capabilityToken, lead });
      detailsCapability = { noteId, token: capabilityToken };
    } catch {
      console.error("[lead_delivery]", JSON.stringify({ folio, destination: "hubspot_details", error_code: "capability_create_failed" }));
    }
  }
  return { ok: true, delivered: true, leadId: id, folio, whatsappUrl, detailsCapability };
}
