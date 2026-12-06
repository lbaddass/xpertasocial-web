import type { EmailMessage, EmailProvider } from "./types";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

export function orderEmailHtml(message: EmailMessage): string {
  const link = escapeHtml(message.link);
  return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#111"><h1>Solicitud ${escapeHtml(message.code)}</h1><p>Importe: ${escapeHtml(message.amountSummary)}</p><p><a href="${link}">Consultar pedido</a></p></body></html>`;
}

/** REST adapter. Runtime wiring intentionally does not select it during Phase 2A. */
export class ResendEmailProvider implements EmailProvider {
  constructor(private readonly apiKey: string, private readonly from: string, private readonly fetcher: typeof fetch = fetch) {}
  async sendOrder(message: EmailMessage): Promise<void> {
    const response = await this.fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: this.from, to: [message.to], subject: `Solicitud ${message.code}`, html: orderEmailHtml(message) }),
    });
    if (!response.ok) throw new Error("email_delivery_failed");
  }
}
