import { acceptInputSchema } from "@/lib/orders/validation";
import { verifyTurnstile } from "@/lib/orders/turnstile";
import { transitionOrder } from "@/lib/orders/service";
import { errorResponse, jsonResponse, getOrderToken, requireCheckoutRuntime, verifyPostOrigin, idempotencyStart, idempotencyComplete, readRequestBodyLimited } from "@/lib/orders/http";
import { sha256Hex, constantTimeEqual, hexToBytes } from "@/lib/orders/crypto";
import { toPublicOrderDto } from "@/lib/orders/dto";
import { OrderRequestError } from "@/lib/orders/errors";
import { enforceOrderRateLimit } from "@/lib/orders/adapters/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const { runtime: services, env } = requireCheckoutRuntime();
    verifyPostOrigin(request, env.CHECKOUT_ORIGINS);
    await enforceOrderRateLimit(request, env, "accept");
    const token = getOrderToken(request);
    const requestBytes = await readRequestBodyLimited(request, 8_000);
    let rawBody: unknown;
    try { rawBody = JSON.parse(new TextDecoder().decode(requestBytes)); } catch { throw new OrderRequestError(422, "invalid_request"); }
    const parsed = acceptInputSchema.safeParse(rawBody);
    if (!parsed.success) throw new OrderRequestError(422, "invalid_request");
    await verifyTurnstile(parsed.data.turnstileToken, env.TURNSTILE_SECRET_KEY, request.headers.get("cf-connecting-ip") ?? undefined);
    const tokenHash = await sha256Hex(token);
    const body = { action: "accept_quote", tokenHash };
    const idem = await idempotencyStart(request, services, body);
    if (idem.cached) return jsonResponse(JSON.parse(idem.cached));
    const order = await services.store.getByTokenHash(tokenHash);
    if (!order || !constantTimeEqual(hexToBytes(order.tokenHash), hexToBytes(tokenHash))) throw new OrderRequestError(404, "order_not_found");
    const updated = await transitionOrder(services.store, order, "esperando_pago", "quote_accepted");
    const dto = toPublicOrderDto(updated, env);
    await idempotencyComplete(services, idem.key, JSON.stringify(dto));
    return jsonResponse(dto);
  } catch (error) {
    return errorResponse(error);
  }
}
