import { Resend } from "resend";
import { LeadConfirmationEmail } from "@/emails/LeadConfirmationEmail";
import { LeadNotificationEmail } from "@/emails/LeadNotificationEmail";
import { SERVICIOS, labelOf } from "./options";
import { site } from "@/config/site";
import type { LeadRecord } from "./types";
import { safeDeliveryErrorCode } from "@/lib/leads/policy";

/**
 * Manda el aviso interno (crítico) y la confirmación al prospecto (no crítica).
 * Lanza error solo si falla el aviso interno.
 */
export async function sendLeadEmails(lead: LeadRecord): Promise<{ confirmOk: boolean }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.LEADS_FROM_EMAIL;
  const configuredTo = (process.env.LEADS_TO_EMAIL ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const to = configuredTo.length ? configuredTo : site.email ? [site.email] : [];
  if (!key || !from || to.length === 0) throw new Error("Resend no está configurado");

  const resend = new Resend(key);

  const internal = await resend.emails.send({
    from,
    to,
    ...(lead.email ? { replyTo: lead.email } : {}),
    subject: `Nuevo lead ${lead.folio}: ${lead.empresa} (${labelOf(SERVICIOS, lead.servicio)})`,
    react: <LeadNotificationEmail lead={lead} />,
  });
  if (internal.error) throw new Error(`Resend (interno): ${internal.error.message}`);

  let confirmError = false;
  if (lead.email) {
    const confirm = await resend.emails.send({
      from,
      to: [lead.email],
      replyTo: to[0],
      subject: "Recibimos tu solicitud de diagnóstico",
      react: <LeadConfirmationEmail lead={lead} />,
    });
    confirmError = Boolean(confirm.error);
    if (confirm.error) console.warn("[lead_delivery]", JSON.stringify({
      folio: lead.folio,
      destination: "resend_confirmation",
      error_code: safeDeliveryErrorCode(confirm.error),
    }));
  }

  return { confirmOk: !confirmError };
}
