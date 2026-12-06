import { OrderRequestError, publicError } from "./errors";
import { sha256Hex } from "./crypto";
import { normalizedJson } from "./validation";
import { getRuntimeEnv, getOrderRuntime } from "./adapters/runtime-env";
import type { OrderRuntime } from "./adapters/runtime-env";

export const ORDER_RESPONSE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

export function jsonResponse(body: unknown, status = 200, extra: HeadersInit = {}): Response {
  return Response.json(body, { status, headers: { ...ORDER_RESPONSE_HEADERS, ...extra } });
}

export function errorResponse(error: unknown): Response {
  const result = publicError(error);
  return jsonResponse(result.body, result.status);
}

export function requireCheckoutRuntime(): { runtime: OrderRuntime; env: ReturnType<typeof getRuntimeEnv> } {
  const env = getRuntimeEnv();
  if (env.NEXT_PUBLIC_CHECKOUT_ENABLED !== "true") throw new OrderRequestError(404, "not_found");
  const runtime = getOrderRuntime(env);
  if (!runtime) throw new OrderRequestError(503, "service_unavailable");
  return { runtime, env };
}

export function verifyPostOrigin(request: Request, allowedOrigins?: string): void {
  const origin = request.headers.get("origin");
  if (!origin) throw new OrderRequestError(403, "origin_denied");
  let normalized: string;
  try { normalized = new URL(origin).origin; } catch { throw new OrderRequestError(403, "origin_denied"); }
  const sameOrigin = new URL(request.url).origin;
  const allowlist = (allowedOrigins ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  if (normalized !== sameOrigin && !allowlist.includes(normalized)) throw new OrderRequestError(403, "origin_denied");
}

export function getOrderToken(request: Request): string {
  const token = request.headers.get("x-order-token") ?? "";
  if (!/^[A-Za-z0-9_-]{22,128}$/.test(token)) throw new OrderRequestError(401, "invalid_order_token");
  return token;
}

export async function idempotencyStart(request: Request, runtime: OrderRuntime, normalizedBody: unknown): Promise<{ key: string; bodyHash: string; cached?: string }> {
  const key = request.headers.get("idempotency-key") ?? "";
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(key)) throw new OrderRequestError(400, "idempotency_key_required");
  const bodyHash = await sha256Hex(normalizedJson(normalizedBody));
  const claim = await runtime.idempotency.claim(key, bodyHash, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
  if (claim === "conflict") throw new OrderRequestError(409, "idempotency_conflict");
  if (claim === "same") {
    const cached = await runtime.idempotency.getResponse(key, bodyHash);
    if (cached) return { key, bodyHash, cached };
    throw new OrderRequestError(409, "request_in_progress");
  }
  return { key, bodyHash };
}

export async function idempotencyComplete(runtime: OrderRuntime, key: string, response: string): Promise<void> {
  await runtime.idempotency.complete(key, response);
}

export async function readRequestBodyLimited(request: Request, limit: number): Promise<Uint8Array> {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw new OrderRequestError(413, "request_too_large"); }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

export function orderResponseHeaders(token?: string): HeadersInit {
  return token ? { ...ORDER_RESPONSE_HEADERS, "X-Order-Token": token, "Access-Control-Expose-Headers": "X-Order-Token" } : ORDER_RESPONSE_HEADERS;
}
