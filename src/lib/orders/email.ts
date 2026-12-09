import type { EmailMessage, EmailProvider } from "./types";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

function formatMoney(cents: number, currency: string): string {
  return `${currency} ${(cents / 100).toFixed(2)}`;
}

export function emailHtml(message: EmailMessage): string {
  const link = escapeHtml(message.link);
  if (message.kind === "quote") {
    const quote = message.quote;
    return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#111"><h1>Cotización ${escapeHtml(message.code)}</h1><p>Inversión: ${escapeHtml(formatMoney(quote.finalAmountCents, quote.currency))}</p><p>Alcance: ${escapeHtml(quote.scope)}</p><p>Plazo: ${escapeHtml(quote.eta)}</p><p>Anticipo: ${escapeHtml(String(quote.depositPct))}%</p><p><a href="${link}">Consultar solicitud</a></p></body></html>`;
  }
  return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#111"><h1>Solicitud ${escapeHtml(message.code)}</h1><p>Importe: ${escapeHtml(message.amountSummary)}</p><p><a href="${link}">Consultar pedido</a></p></body></html>`;
}

export function orderEmailHtml(message: Omit<Extract<EmailMessage, { kind: "order_confirmation" }>, "kind">): string {
  return emailHtml({ ...message, kind: "order_confirmation" });
}

function subjectFor(message: EmailMessage): string {
  return message.kind === "quote" ? `Cotización ${message.code}` : `Solicitud ${message.code}`;
}

/** Default provider: records only safe message metadata in the runtime log, never recipient data. */
export class LogEmailProvider implements EmailProvider {
  readonly name = "log" as const;
  constructor(private readonly logger: (entry: Record<string, string>) => void = (entry) => console.info("order_email", entry)) {}
  async send(message: EmailMessage): Promise<void> {
    this.logger({ provider: this.name, kind: message.kind, code: message.code, outcome: "simulated" });
  }
}

/** Resend REST adapter. It is selected only when explicitly enabled at runtime. */
export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend" as const;
  constructor(private readonly apiKey: string, private readonly from: string, private readonly fetcher: typeof fetch = fetch) {}
  async send(message: EmailMessage): Promise<void> {
    const response = await this.fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: this.from, to: [message.to], subject: subjectFor(message), html: emailHtml(message) }),
    });
    if (!response.ok) throw new Error("email_delivery_failed");
  }
}

export function createEmailProvider(options: {
  resendEnabled?: string;
  apiKey?: string;
  from?: string;
  fetcher?: typeof fetch;
  logger?: (entry: Record<string, string>) => void;
} = {}): EmailProvider {
  if (options.resendEnabled !== "true") return new LogEmailProvider(options.logger);
  if (!options.apiKey || !options.from) {
    return {
      name: "resend",
      async send() { throw new Error("resend_config_missing"); },
    };
  }
  return new ResendEmailProvider(options.apiKey, options.from, options.fetcher);
}
