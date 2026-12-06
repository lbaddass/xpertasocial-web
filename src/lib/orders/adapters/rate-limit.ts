import { sha256Hex } from "../crypto";
import { OrderRequestError } from "../errors";
import { InMemoryRateLimitStore } from "./memory";

export type RateLimitEnv = {
  APP_ENV?: string;
  ORDERS_STORE?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
};

const memoryLimiter = new InMemoryRateLimitStore();

export async function enforceOrderRateLimit(
  request: Request,
  env: RateLimitEnv,
  scope: "create" | "accept" | "proof",
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const remoteAddress = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const key = `orders:${scope}:${await sha256Hex(remoteAddress)}`;
  const maximum = scope === "create" ? 30 : 60;
  if (env.APP_ENV !== "production" && env.ORDERS_STORE === "memory") {
    if (!(await memoryLimiter.limit(key, maximum, 60))) throw new OrderRequestError(429, "rate_limited");
    return;
  }

  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new OrderRequestError(503, "service_unavailable");
  let endpoint: URL;
  try { endpoint = new URL(`${url.replace(/\/+$/, "")}/pipeline`); } catch { throw new OrderRequestError(503, "service_unavailable"); }
  if (endpoint.protocol !== "https:") throw new OrderRequestError(503, "service_unavailable");

  let response: Response;
  try {
    response = await fetcher(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, "60", "NX"]]),
      cache: "no-store",
    });
  } catch {
    throw new OrderRequestError(503, "service_unavailable");
  }
  if (!response.ok) throw new OrderRequestError(503, "service_unavailable");
  const result = await response.json() as Array<{ result?: number; error?: string }>;
  const count = Number(result[0]?.result);
  if (!Number.isFinite(count)) throw new OrderRequestError(503, "service_unavailable");
  if (count > maximum) throw new OrderRequestError(429, "rate_limited");
}
