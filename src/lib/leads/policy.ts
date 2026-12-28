export type DeliveryAttemptState = {
  name: string;
  durable: boolean;
  status: "fulfilled" | "rejected";
};

export type DeliverySummary = {
  delivered: boolean;
  durable: string[];
  failed: string[];
  notified: boolean;
};

export function isHoneypotFilled(value: unknown): boolean {
  return typeof value === "string" && value.length > 0;
}

export function isConfirmedLeadDelivery(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const body = value as { delivered?: unknown; id?: unknown; leadId?: unknown };
  const hasId = [body.id, body.leadId].some((id) => typeof id === "string" && id.length > 0);
  return body.delivered === true && hasId;
}

export function evaluateDelivery(
  attempts: DeliveryAttemptState[],
  notified: boolean,
  options: { production: boolean; logMode: boolean },
): DeliverySummary {
  const fulfilled = attempts.filter((attempt) => attempt.status === "fulfilled");
  const durable = fulfilled
    .filter((attempt) => attempt.durable && attempt.name !== "log")
    .map((attempt) => attempt.name);
  const failed = attempts
    .filter((attempt) => attempt.status === "rejected")
    .map((attempt) => attempt.name);
  const localLogOnly =
    !options.production &&
    options.logMode &&
    fulfilled.some((attempt) => attempt.name === "log");

  return {
    delivered: durable.length > 0 || notified || localLogOnly,
    durable,
    failed,
    notified,
  };
}

/** Returns only an HTTP origin and pathname; query, fragment and credentials are discarded. */
export function sanitizeReferrer(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return `${url.origin}${url.pathname}`.slice(0, 300);
  } catch {
    return undefined;
  }
}

export function safeDeliveryErrorCode(error: unknown): string {
  if (error instanceof Error && /not configured|no está configurado/i.test(error.message)) {
    return "destination_not_configured";
  }
  const message = error instanceof Error ? error.message : "";
  const status = /\b(?:HubSpot|Webhook|Resend)(?: \([^)]*\))?:?\s*(\d{3})\b/i.exec(message)?.[1];
  return status ? `http_${status}` : "provider_error";
}

export function canBypassTurnstileForTesting(options: {
  enabled: boolean;
  nodeEnv?: string;
  vercelEnv?: string;
}): boolean {
  if (!options.enabled) return false;
  if (options.vercelEnv === "production") return false;
  if (options.vercelEnv === "preview") return true;
  return options.nodeEnv === "development" && !options.vercelEnv;
}
