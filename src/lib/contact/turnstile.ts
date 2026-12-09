const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstile(token: string, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    // El modo por defecto preserva los formularios; el modo estricto falla cerrado.
    return process.env.LEADS_REQUIRE_TURNSTILE !== "true";
  }
  if (!token || token === "dev") return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body, cache: "no-store" });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) console.warn("[lead] Turnstile rechazado", data["error-codes"]);
    return data.success === true;
  } catch (err) {
    console.error("[lead] Error verificando Turnstile", err);
    return false;
  }
}
