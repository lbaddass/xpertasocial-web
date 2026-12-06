import { priceCart, type AuditCredit } from "@/lib/checkout/pricing";
import { randomBytes } from "./crypto";
import { createOrderCode, createOrderToken, createPaymentReference } from "./tokens";
import { OrderRequestError } from "./errors";
import { canTransition } from "./state";
import type { EmailProvider, NewOrder, Order, OrderCustomer, OrderStatus, OrderStore } from "./types";

function randomFourDigit(): number {
  const bytes = randomBytes(2);
  return ((bytes[0]! << 8) | bytes[1]!) % 10_000;
}

export async function createOrderRecord(options: {
  store: OrderStore;
  customer: OrderCustomer;
  cart: Array<{ sku: string; qty?: number }>;
  credits?: readonly AuditCredit[];
  now?: Date;
}): Promise<{ order: Order; token: string }> {
  const now = options.now ?? new Date();
  const pricing = priceCart(options.cart, { credits: options.credits, now });
  if (pricing.errors.length || !pricing.orders.length) throw new OrderRequestError(422, "invalid_cart");
  const status: OrderStatus = pricing.orders.every((item) => item.mode === "pay_now") ? "esperando_pago" : "solicitud";
  const { token, tokenHash } = await createOrderToken();

  let candidate: NewOrder | undefined;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = createOrderCode(now, randomFourDigit());
    const reference = createPaymentReference();
    if (await options.store.getByCode(code) || await options.store.hasReference(reference)) continue;
    candidate = {
      code,
      reference,
      tokenHash,
      status,
      customer: structuredClone(options.customer),
      cart: structuredClone(options.cart),
      pricing,
      proofs: [],
      expiresAt: new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString(),
    };
    break;
  }
  if (!candidate) throw new OrderRequestError(503, "order_unavailable");

  let order: Order;
  try { order = await options.store.create(candidate); }
  catch { throw new OrderRequestError(503, "order_unavailable"); }
  return { order, token };
}

export async function transitionOrder(store: OrderStore, order: Order, next: OrderStatus, type: string): Promise<Order> {
  if (!canTransition(order.status, next)) throw new OrderRequestError(409, "invalid_order_transition");
  const at = new Date().toISOString();
  return store.transition(order.id, next, at, type);
}

export async function sendOrderNotification(store: OrderStore, order: Order, provider: EmailProvider): Promise<boolean> {
  try {
    await provider.sendOrder({
      to: order.customer.email,
      code: order.code,
      amountSummary: order.pricing.orders.map((item) => `${item.currency} ${item.totalCents === null ? "Por cotizar" : (item.totalCents / 100).toFixed(2)}`).join(" · "),
      link: "/order",
    });
    return true;
  } catch {
    await store.appendEvent({ id: crypto.randomUUID(), orderId: order.id, type: "email_failed", at: new Date().toISOString(), metadata: { reason: "provider_error" } });
    return false;
  }
}
