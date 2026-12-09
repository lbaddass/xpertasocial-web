import { describe, expect, it, vi } from "vitest";
import { createOrderWorkflow, createOrderRecord, transitionOrder } from "@/lib/orders/service";
import { InMemoryEmailBudgetCounter, InMemoryOrderStore } from "@/lib/orders/adapters/memory";
import { DEFAULT_DAILY_EMAIL_BUDGET, getDailyEmailBudget } from "@/lib/orders/email-budget";
import { createEmailProvider } from "@/lib/orders/email";
import type { EmailMessage, EmailProvider } from "@/lib/orders/types";

const customer = { name: "Synthetic User", company: "Example Ltd", email: "test@example.invalid", whatsapp: "+5215555555555" };
const fixedNow = () => new Date("2026-12-08T12:00:00.000Z");

describe("order email provider and budget", () => {
  it("selects log by default and enables Resend only with the explicit flag", () => {
    expect(createEmailProvider().name).toBe("log");
    expect(createEmailProvider({ resendEnabled: "false", apiKey: "synthetic", from: "test@example.invalid" }).name).toBe("log");
    expect(createEmailProvider({ resendEnabled: "true", apiKey: "synthetic", from: "test@example.invalid" }).name).toBe("resend");
    expect(createEmailProvider({ resendEnabled: "true" }).name).toBe("resend");
  });

  it("has configurable separate daily quotas and a non-persistent counter", async () => {
    expect(DEFAULT_DAILY_EMAIL_BUDGET).toEqual({ orders: 80, leads: 20 });
    expect(getDailyEmailBudget({ DAILY_ORDER_EMAIL_BUDGET: "75", DAILY_LEAD_EMAIL_BUDGET: "15" })).toEqual({ orders: 75, leads: 15 });
    const counter = new InMemoryEmailBudgetCounter();
    await expect(counter.consume("orders", "2026-12-08", 1)).resolves.toBe(true);
    await expect(counter.consume("orders", "2026-12-08", 1)).resolves.toBe(false);
    await expect(counter.consume("leads", "2026-12-08", 1)).resolves.toBe(true);
  });

  it("keeps an order when mail fails and records queued and failed events without PII", async () => {
    const store = new InMemoryOrderStore();
    const created = await createOrderRecord({
      store, customer, cart: [{ sku: "google-essential" }], now: fixedNow(),
      emailProvider: { name: "resend", send: async () => { throw new Error("synthetic failure"); } },
      emailBudgetCounter: new InMemoryEmailBudgetCounter(),
    });
    expect(await store.getById(created.order.id)).toMatchObject({ id: created.order.id });
    const events = store.getEventsForTest(created.order.id);
    expect(events.map((event) => event.type)).toContain("email_queued");
    expect(events.map((event) => event.type)).toContain("email_failed");
    expect(JSON.stringify(events)).not.toContain("example.invalid");
  });

  it("records a budget failure without attempting to send and still returns the saved order", async () => {
    const store = new InMemoryOrderStore();
    const send = vi.fn();
    const created = await createOrderRecord({
      store, customer, cart: [{ sku: "google-essential" }], now: fixedNow(),
      emailProvider: { name: "log", send },
      emailBudgetCounter: new InMemoryEmailBudgetCounter(),
      dailyEmailBudget: { orders: 0, leads: 20 },
    });
    expect(await store.getById(created.order.id)).not.toBeNull();
    expect(send).not.toHaveBeenCalled();
    expect(store.getEventsForTest(created.order.id).at(-1)?.metadata?.reason).toBe("daily_budget_exhausted");
  });
});

describe("order workflow domain actions", () => {
  it("saves quote terms, transitions state, records event, and sends quote through EmailProvider", async () => {
    const store = new InMemoryOrderStore();
    const created = await createOrderRecord({ store, customer, cart: [{ sku: "system-capture" }], now: fixedNow() });
    const messages: EmailMessage[] = [];
    const emailProvider: EmailProvider = { name: "log", async send(message) { messages.push(message); } };
    const workflow = createOrderWorkflow({ store, emailProvider, emailBudgetCounter: new InMemoryEmailBudgetCounter(), now: fixedNow });
    const result = await workflow.sendQuote({
      orderId: created.order.id,
      finalAmount: { amountCents: 950_000, currency: "MXN" },
      scope: "Landing, medición y configuración de campañas",
      eta: "20 días hábiles",
      depositPct: 50,
    });
    expect(result).toMatchObject({ status: "cotizacion_enviada", quote: { finalAmountCents: 950_000, currency: "MXN", depositPct: 50 } });
    expect(messages[0]).toMatchObject({ kind: "quote", code: created.order.code, quote: result.quote });
    expect(store.getEventsForTest(created.order.id).map((event) => event.type)).toEqual(["order_created", "email_queued", "quote_sent", "email_queued"]);
  });

  it("rejects invalid or repeated lifecycle actions and records milestone events", async () => {
    const store = new InMemoryOrderStore();
    const quoteOrder = await createOrderRecord({ store, customer, cart: [{ sku: "system-capture" }], now: fixedNow() });
    const paidOrder = await createOrderRecord({ store, customer, cart: [{ sku: "google-essential" }], now: fixedNow() });
    const workflow = createOrderWorkflow({ store, emailProvider: createEmailProvider(), now: fixedNow });
    await expect(workflow.sendQuote({ orderId: quoteOrder.order.id, finalAmount: { amountCents: 0, currency: "MXN" }, scope: "x", eta: "1 día", depositPct: 50 })).rejects.toMatchObject({ code: "invalid_quote" });
    await expect(workflow.markDelivered({ orderId: paidOrder.order.id })).rejects.toMatchObject({ code: "invalid_order_transition" });
    await expect(workflow.markPaid({ orderId: paidOrder.order.id })).resolves.toMatchObject({ status: "pagado" });
    let order = await store.getById(paidOrder.order.id);
    order = await transitionOrder(store, order!, "onboarding", "onboarding_started", fixedNow().toISOString());
    order = await transitionOrder(store, order, "activo", "service_activated", fixedNow().toISOString());
    await expect(workflow.advanceMilestone({ orderId: order.id, milestone: "Entrega inicial" })).resolves.toMatchObject({ completedMilestones: ["Entrega inicial"] });
    await expect(workflow.advanceMilestone({ orderId: order.id, milestone: "Entrega inicial" })).rejects.toMatchObject({ code: "milestone_already_advanced" });
    await expect(workflow.markDelivered({ orderId: order.id })).resolves.toMatchObject({ status: "completado" });
  });
});
