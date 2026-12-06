import { OrderRequestError } from "./errors";

export async function verifyTurnstile(token: string, secret: string | undefined, remoteIp?: string, verifyUrl?: string): Promise<void> {
  if (!secret) throw new OrderRequestError(503, "verification_unavailable");
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);
  let response: Response;
  try {
    response = await fetch(verifyUrl ?? "https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" }, cache: "no-store" });
  } catch {
    throw new OrderRequestError(503, "verification_unavailable");
  }
  if (!response.ok) throw new OrderRequestError(503, "verification_unavailable");
  const result = await response.json() as { success?: boolean };
  if (result.success !== true) throw new OrderRequestError(403, "verification_failed");
}
