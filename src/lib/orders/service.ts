import { priceCart, type AuditCredit } from "@/lib/checkout/pricing";
import { randomBytes } from "./crypto";
import { createOrderCode, createOrderToken, createPaymentReference } from "./tokens";
import { OrderRequestError } from "./errors";
import { canTransition } from "./state";
import { LogEmailProvider } from "./email";
import { getDailyEmailBudget } from "./email-budget";
import { CHECKOUT_DEFAULTS, type CheckoutTaxConfig } from "@/config/checkout";
import type { DailyEmailBudget, EmailBudgetCounter, EmailProvider, NewOrder, Order, OrderCustomer, OrderStatus, OrderStore, QuoteTerms } from "./types";

const defaultEmailProvider = new LogEmailProvider();
const defaultBudget: DailyEmailBudget = getDailyEmailBudget();

function randomFourDigit(): number {
  const bytes = randomBytes(2);
  return ((bytes[0]! << 8) | bytes[1]!) % 10_000;
}

export async function createOrderRecord(options: {
  store: OrderStore;
  customer: OrderCustomer;
  cart: Array<{ sku: string; qty?: number }>;
  credits?: readonly AuditCredit[];
  taxConfig?: CheckoutTaxConfig;
  now?: Date;
  emailProvider?: EmailProvider;
  emailBudgetCounter?: EmailBudgetCounter;
  dailyEmailBudget?: DailyEmailBudget;
}): Promise<{ order: Order; token: string }> {
  const now = options.now ?? new Date();
  const pricing = priceCart(options.cart, { credits: options.credits, now, taxConfig: options.taxConfig });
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
      expiresAt: new Date(now.getTime() + CHECKOUT_DEFAULTS.expiryHours * 60 * 60 * 1000).toISOString(),
    };
    break;
  }
  if (!candidate) throw new OrderRequestError(503, "order_unavailable");

  let order: Order;
  try { order = await options.store.create(candidate); }
  catch { throw new OrderRequestError(503, "order_unavailable"); }
  await sendOrderNotification(
    options.store,
    order,
    options.emailProvider ?? defaultEmailProvider,
    options.emailBudgetCounter,
    options.dailyEmailBudget ?? defaultBudget,
    now,
  );
  return { order, token };
}

export async function transitionOrder(store: OrderStore, order: Order, next: OrderStatus, type: string, at = new Date().toISOString()): Promise<Order> {
  if (!canTransition(order.status, next)) throw new OrderRequestError(409, "invalid_order_transition");
  return store.transition(order.id, next, at, type);
}

async function recordEmailEvent(store: OrderStore, order: Order, type: "email_queued" | "email_failed", at: string, metadata: Record<string, string | number | boolean | null>): Promise<void> {
  try { await store.appendEvent({ id: crypto.randomUUID(), orderId: order.id, type, at, metadata }); }
  catch { console.error("order_email_event_write_failed", { orderId: order.id, type }); }
}

async function deliverEmail(options: {
  store: OrderStore;
  order: Order;
  provider: EmailProvider;
  counter?: EmailBudgetCounter;
  budget: DailyEmailBudget;
  at: Date;
  message: Parameters<EmailProvider["send"]>[0];
}): Promise<boolean> {
  const day = options.at.toISOString().slice(0, 10);
  try {
    if (options.counter && !await options.counter.consume("orders", day, options.budget.orders)) {
      await recordEmailEvent(options.store, options.order, "email_failed", options.at.toISOString(), { reason: "daily_budget_exhausted" });
      return false;
    }
    await recordEmailEvent(options.store, options.order, "email_queued", options.at.toISOString(), { provider: options.provider.name, kind: options.message.kind });
    await options.provider.send(options.message);
    return true;
  } catch {
    await recordEmailEvent(options.store, options.order, "email_failed", options.at.toISOString(), { reason: "provider_or_budget_error" });
    return false;
  }
}

export async function sendOrderNotification(
  store: OrderStore,
  order: Order,
  provider: EmailProvider,
  counter?: EmailBudgetCounter,
  budget: DailyEmailBudget = defaultBudget,
  now = new Date(),
): Promise<boolean> {
  return deliverEmail({
    store, order, provider, counter, budget, at: now,
    message: {
      kind: "order_confirmation",
      to: order.customer.email,
      code: order.code,
      amountSummary: order.pricing.orders.map((item) => `${item.currency} ${item.totalCents === null ? "Por cotizar" : (item.totalCents / 100).toFixed(2)}`).join(" · "),
      link: "/order",
    },
  });
}

export function createOrderWorkflow(deps: {
  store: OrderStore;
  emailProvider: EmailProvider;
  emailBudgetCounter?: EmailBudgetCounter;
  dailyEmailBudget?: DailyEmailBudget;
  now?: () => Date;
  orderLink?: (order: Order) => string;
}) {
  const now = () => deps.now?.() ?? new Date();
  const getOrder = async (orderId: string) => {
    const order = await deps.store.getById(orderId);
    if (!order) throw new OrderRequestError(404, "order_not_found");
    return order;
  };
  const budget = deps.dailyEmailBudget ?? defaultBudget;

  return {
    async sendQuote(input: { orderId: string; finalAmount: { amountCents: number; currency: QuoteTerms["currency"] }; scope: string; eta: string; depositPct: number }): Promise<Order> {
      const order = await getOrder(input.orderId);
      const scope = input.scope.trim();
      const eta = input.eta.trim();
      if (!Number.isSafeInteger(input.finalAmount.amountCents) || input.finalAmount.amountCents <= 0 || !scope || scope.length > 3000 || !eta || eta.length > 120 || !Number.isInteger(input.depositPct) || input.depositPct < 0 || input.depositPct > 100) {
        throw new OrderRequestError(422, "invalid_quote");
      }
      if (!canTransition(order.status, "cotizacion_enviada")) throw new OrderRequestError(409, "invalid_order_transition");
      const at = now();
      const quote: QuoteTerms = { finalAmountCents: input.finalAmount.amountCents, currency: input.finalAmount.currency, scope, eta, depositPct: input.depositPct };
      const updated = await deps.store.saveQuote(order.id, quote, at.toISOString());
      await deliverEmail({
        store: deps.store,
        order: updated,
        provider: deps.emailProvider,
        counter: deps.emailBudgetCounter,
        budget,
        at,
        message: { kind: "quote", to: updated.customer.email, code: updated.code, quote, link: deps.orderLink?.(updated) ?? "/order" },
      });
      return updated;
    },
    async markPaid(input: { orderId: string }): Promise<Order> {
      const order = await getOrder(input.orderId);
      if (!canTransition(order.status, "pagado")) throw new OrderRequestError(409, "invalid_order_transition");
      return transitionOrder(deps.store, order, "pagado", "payment_marked_paid", now().toISOString());
    },
    async markDelivered(input: { orderId: string }): Promise<Order> {
      const order = await getOrder(input.orderId);
      if (!canTransition(order.status, "completado")) throw new OrderRequestError(409, "invalid_order_transition");
      return transitionOrder(deps.store, order, "completado", "delivery_marked", now().toISOString());
    },
    async advanceMilestone(input: { orderId: string; milestone: string }): Promise<Order> {
      const order = await getOrder(input.orderId);
      const milestone = input.milestone.trim();
      if (!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,79}$/u.test(milestone)) throw new OrderRequestError(422, "invalid_milestone");
      try { return await deps.store.recordMilestone(order.id, milestone, now().toISOString()); }
      catch (error) {
        if (error instanceof Error && error.message === "milestone_already_advanced") throw new OrderRequestError(409, "milestone_already_advanced");
        if (error instanceof Error && error.message === "milestone_not_allowed") throw new OrderRequestError(409, "milestone_not_allowed");
        throw error;
      }
    },
  };
}
