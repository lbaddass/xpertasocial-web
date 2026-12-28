import { canBypassTurnstileForTesting } from "../leads/policy";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstile(token: string, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    const allowed = canBypassTurnstileForTesting({
      enabled: process.env.TURNSTILE_TEST_MODE === "true",
      nodeEnv: process.env.NODE_ENV,
      vercelEnv: process.env.VERCEL_ENV,
    });
    if (allowed) return true;
    console.error("[lead_security]", JSON.stringify({ error_code: "turnstile_secret_missing" }));
    return false;
  }
  if (!token || token === "dev") return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body, cache: "no-store" });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) console.warn("[lead_security]", JSON.stringify({
      destination: "turnstile",
      error_code: data["error-codes"]?.[0] ?? "token_rejected",
    }));
    return data.success === true;
  } catch {
    console.error("[lead_security]", JSON.stringify({ destination: "turnstile", error_code: "siteverify_unavailable" }));
    return false;
  }
}
