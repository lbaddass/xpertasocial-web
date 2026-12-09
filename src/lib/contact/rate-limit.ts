import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

let limiter: Ratelimit | null | undefined;

function getLimiter(): Ratelimit | null {
  if (limiter !== undefined) return limiter;
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    limiter = null;
    return limiter;
  }
  limiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(5, "10 m"), // 5 envíos por IP cada 10 minutos
    prefix: "xs-lead",
  });
  return limiter;
}

/** true = permitido. El modo estricto falla cerrado si Upstash falta o no responde. */
export async function checkRateLimit(identifier: string): Promise<boolean> {
  const failClosed = process.env.LEADS_REQUIRE_TURNSTILE === "true";
  const l = getLimiter();
  if (!l) return !failClosed;
  try {
    const { success } = await l.limit(identifier);
    return success;
  } catch (err) {
    console.error("[lead] Rate limit no disponible", err);
    return !failClosed;
  }
}
