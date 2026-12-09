import { createOrderRecord } from "@/lib/orders/service";
import { orderInputSchema } from "@/lib/orders/validation";
import { verifyTurnstile } from "@/lib/orders/turnstile";
import { jsonResponse, errorResponse, requireCheckoutRuntime, verifyPostOrigin, idempotencyStart, idempotencyComplete, ORDER_RESPONSE_HEADERS, readRequestBodyLimited } from "@/lib/orders/http";
import { toPublicOrderDto } from "@/lib/orders/dto";
import { enforceOrderRateLimit } from "@/lib/orders/adapters/rate-limit";
import { checkoutTaxConfigFromEnv } from "@/config/checkout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const { runtime: services, env } = requireCheckoutRuntime();
    verifyPostOrigin(request, env.CHECKOUT_ORIGINS);
    await enforceOrderRateLimit(request, env, "create");
    const rawBody = await readRequestBodyLimited(request, 32_000);
    let value: unknown;
    try { value = JSON.parse(new TextDecoder().decode(rawBody)); } catch { return jsonResponse({ error: "invalid_request" }, 422); }
    const parsed = orderInputSchema.safeParse(value);
    if (!parsed.success) return jsonResponse({ error: "invalid_request" }, 422);
    await verifyTurnstile(parsed.data.turnstileToken, env.TURNSTILE_SECRET_KEY, request.headers.get("cf-connecting-ip") ?? undefined);
    const idempotencyBody = { customer: parsed.data.customer, cart: parsed.data.cart };
    const idem = await idempotencyStart(request, services, idempotencyBody);
    if (idem.cached) {
      return jsonResponse(JSON.parse(idem.cached), 200);
    }
    const created = await createOrderRecord({
      store: services.store,
      customer: parsed.data.customer,
      cart: parsed.data.cart,
      taxConfig: checkoutTaxConfigFromEnv(env),
      emailProvider: services.email,
      emailBudgetCounter: services.emailBudgetCounter,
      dailyEmailBudget: services.dailyEmailBudget,
    });
    const dto = toPublicOrderDto(created.order, env);
    await idempotencyComplete(services, idem.key, JSON.stringify(dto));
    return jsonResponse(dto, 201, { ...ORDER_RESPONSE_HEADERS, "X-Order-Token": created.token, "Access-Control-Expose-Headers": "X-Order-Token" });
  } catch (error) {
    return errorResponse(error);
  }
}
