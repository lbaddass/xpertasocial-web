import { describe, expect, it } from "vitest";
import { priceCart, splitFixedFromQuote, type AuditCredit } from "@/lib/checkout/pricing";
import { checkoutTaxConfigFromEnv } from "@/config/checkout";

const now = new Date("2026-11-29T12:00:00.000Z");
const paidCredit = (overrides: Partial<AuditCredit> = {}): AuditCredit => ({
  id: "credit-1",
  auditSku: "audit-google",
  currency: "MXN",
  amountCents: 150_000,
  paidAt: "2026-11-01T12:00:00.000Z",
  ...overrides,
});

describe("checkout pricing rules", () => {
  it("replaces mutually exclusive plans with the most recently selected one", () => {
    const result = priceCart([{ sku: "google-essential" }, { sku: "google-performance" }], { now });
    expect(result.orders[0]?.lines.map((line) => line.sku)).toEqual(["google-performance"]);
    expect(result.notices.some((notice) => notice.code === "exclusive_plan_replaced")).toBe(true);
  });

  it("requires an eligible project before adding maintenance; web-custom is excluded", () => {
    const alone = priceCart([{ sku: "web-maintenance" }], { now });
    expect(alone.errors.some((error) => error.code === "maintenance_requires_project")).toBe(true);

    const customOnly = priceCart([{ sku: "web-custom" }, { sku: "web-maintenance" }], { now });
    expect(customOnly.errors.some((error) => error.code === "maintenance_requires_project")).toBe(true);

    const valid = priceCart([{ sku: "web-nextjs" }, { sku: "web-maintenance" }], { now });
    expect(valid.errors).toEqual([]);
    expect(valid.orders[0]?.lines.map((line) => line.sku)).toEqual(["web-nextjs", "web-maintenance"]);
  });

  it("reports non-blocking overlap between a web project and a site system", () => {
    const result = priceCart([{ sku: "web-nextjs" }, { sku: "system-presence" }], { now });
    expect(result.orders[0]?.lines).toHaveLength(2);
    expect(result.notices.some((notice) => notice.code === "web_system_overlap")).toBe(true);
  });

  it("removes included items from blocking package conflicts", () => {
    const capture = priceCart([
      { sku: "system-capture" },
      { sku: "google-kit" },
      { sku: "google-account" },
      { sku: "google-conversions" },
      { sku: "google-ga4" },
      { sku: "google-remarketing" },
    ], { now });
    expect(capture.orders[0]?.lines.map((line) => line.sku)).toEqual(["system-capture"]);
    expect(capture.notices.filter((notice) => notice.code === "included_item_removed")).toHaveLength(5);

    const seo = priceCart([{ sku: "audit-seo-ai" }, { sku: "seo-audit" }, { sku: "seo-ai-audit" }], { now });
    expect(seo.orders[0]?.lines.map((line) => line.sku)).toEqual(["audit-seo-ai"]);
  });

  it("bundles all four Google setup pieces and calculates savings from catalog prices", () => {
    const result = priceCart([
      { sku: "google-account" },
      { sku: "google-conversions" },
      { sku: "google-ga4" },
      { sku: "google-remarketing" },
    ], { now });
    expect(result.orders[0]?.lines.map((line) => line.sku)).toEqual(["google-kit"]);
    expect(result.orders[0]?.mode).toBe("pay_now");
    expect(result.savingsCents).toBe(150_000);
  });

  it("suggests the Google kit for three pieces, without substituting them", () => {
    const result = priceCart([
      { sku: "google-account" },
      { sku: "google-conversions" },
      { sku: "google-ga4" },
    ], { now });
    expect(result.orders[0]?.mode).toBe("quote");
    expect(result.orders[0]?.indicativeFrom?.binding).toBe(false);
    expect(result.notices.some((notice) => notice.code === "google_kit_suggestion")).toBe(true);
  });

  it("keeps quote amounts non-binding and exposes the sum of known lower bounds", () => {
    const result = priceCart([{ sku: "web-landing-express" }, { sku: "system-capture" }], { now });
    expect(result.orders[0]?.mode).toBe("quote");
    expect(result.orders[0]?.totalCents).toBeNull();
    expect(result.orders[0]?.lines.every((line) => !line.binding)).toBe(true);
    expect(result.orders[0]?.indicativeFrom).toEqual({ amountCents: 1_000_000, binding: false });
  });

  it("splits a mixed-currency cart into orders sharing one group id", () => {
    const result = priceCart([{ sku: "amazon-arranque" }, { sku: "google-kit" }], { groupId: "group-test", now });
    expect(result.orders).toHaveLength(2);
    expect(new Set(result.orders.map((order) => order.currency))).toEqual(new Set(["USD", "MXN"]));
    expect(result.orders.map((order) => order.groupId)).toEqual(["group-test", "group-test"]);
    expect(result.orders.every((order) => order.mode === "pay_now")).toBe(true);
  });

  it("makes all currency orders quote-mode when any cart line needs a quote", () => {
    const result = priceCart([{ sku: "amazon-arranque" }, { sku: "web-custom" }], { groupId: "group-quote", now });
    expect(result.orders).toHaveLength(2);
    expect(result.orders.every((order) => order.mode === "quote" && order.totalCents === null)).toBe(true);
    expect(result.orders.every((order) => order.lines.every((line) => !line.binding))).toBe(true);
  });

  it("can split fixed and quote lines without changing UI behavior", () => {
    expect(splitFixedFromQuote([{ sku: "amazon-audit" }, { sku: "amazon-listing" }])).toEqual({
      fixed: [{ sku: "audit-amazon", qty: 1 }],
      quote: [{ sku: "amazon-listing", qty: 1 }],
    });
  });

  it("accepts up to 50 listing products and rejects quantities above the total", () => {
    const valid = priceCart([{ sku: "amazon-listing", qty: 50 }], { now });
    expect(valid.orders[0]?.lines[0]?.qty).toBe(50);
    const invalid = priceCart([{ sku: "amazon-listing", qty: 51 }], { now });
    expect(invalid.errors.some((error) => error.code === "invalid_quantity")).toBe(true);
    const combined = priceCart([{ sku: "amazon-listing", qty: 30 }, { sku: "amazon-listing", qty: 21 }], { now });
    expect(combined.errors.some((error) => error.code === "invalid_quantity")).toBe(true);
  });

  it("applies an unexpired same-currency audit credit before MXN VAT, capped at month one", () => {
    const result = priceCart([{ sku: "google-essential" }], { credits: [paidCredit()], now });
    const order = result.orders[0]!;
    expect(order.subtotalCents).toBe(300_000);
    expect(order.creditCents).toBe(150_000);
    expect(order.taxBaseCents).toBe(150_000);
    expect(order.taxCents).toBe(24_000);
    expect(order.totalCents).toBe(174_000);
    expect(order.creditLines).toEqual([{ sku: "credit-credit-1", auditSku: "audit-google", amountCents: -150_000, installment: 1 }]);
    expect(order.charges.map((charge) => charge.offsetMonths)).toEqual([0, 1, 2]);
    expect(order.charges[0]?.amountCents).toBe(150_000);
  });

  it("caps a credit at the first monthly installment and never makes the charge negative", () => {
    const result = priceCart([{ sku: "google-essential" }], {
      credits: [paidCredit({ amountCents: 500_000 })],
      now,
    });
    const order = result.orders[0]!;
    expect(order.creditCents).toBe(300_000);
    expect(order.taxBaseCents).toBe(0);
    expect(order.taxCents).toBe(0);
    expect(order.totalCents).toBe(0);
    expect(order.charges[0]?.amountCents).toBe(0);
  });

  it("marks quote-plan credits pending and rejects expired, future, consumed, or wrong-currency credits", () => {
    const pending = priceCart([{ sku: "amazon-escala" }], {
      credits: [paidCredit({ auditSku: "audit-amazon", currency: "USD", amountCents: 14_900 })],
      now,
    });
    expect(pending.orders[0]?.pendingCreditIds).toEqual(["credit-1"]);
    expect(pending.orders[0]?.lines[0]?.creditPending).toBe(true);
    expect(pending.orders[0]?.creditCents).toBe(0);

    const expired = paidCredit({ paidAt: "2026-10-29T12:00:00.000Z" });
    const future = paidCredit({ id: "future", paidAt: "2026-12-01T12:00:00.000Z" });
    const consumed = paidCredit({ id: "used", consumedAt: "2026-11-10T00:00:00.000Z" });
    const wrongCurrency = paidCredit({ id: "wrong", currency: "USD" });
    const ignored = priceCart([{ sku: "google-essential" }], { credits: [expired, future, consumed, wrongCurrency], now });
    expect(ignored.orders[0]?.creditCents).toBe(0);
  });

  it("provides a relative monthly schedule and a 50/50 quote template", () => {
    const monthly = priceCart([{ sku: "amazon-arranque" }], { now }).orders[0]!;
    expect(monthly.totalCents).toBe(45_000);
    expect(monthly.charges.map(({ installment, offsetMonths, due }) => ({ installment, offsetMonths, due }))).toEqual([
      { installment: 1, offsetMonths: 0, due: "today" },
      { installment: 2, offsetMonths: 1, due: "scheduled" },
      { installment: 3, offsetMonths: 2, due: "scheduled" },
    ]);

    const project = priceCart([{ sku: "system-capture" }], { now }).orders[0]!;
    expect(project.projectSplit).toEqual({ depositPercent: 50, balancePercent: 50, finalAmountCents: null });
    expect(project.charges.map((charge) => charge.due)).toEqual(["today", "at_delivery"]);
    expect(project.charges.every((charge) => charge.amountCents === null)).toBe(true);
  });

  it("uses configured tax modes, defaulting MXN to 16% and USD to none", () => {
    const noTax = priceCart([{ sku: "amazon-arranque" }], { now }).orders[0]!;
    const taxable = priceCart([{ sku: "amazon-arranque" }], { now, taxConfig: checkoutTaxConfigFromEnv({ TAX_MODE_USD: "mxn_rate" }) }).orders[0]!;
    expect(noTax.taxCents).toBe(0);
    expect(taxable.taxCents).toBe(7_200);
    expect(taxable.totalCents).toBe(52_200);

    const mxnDefault = priceCart([{ sku: "google-kit" }], { now }).orders[0]!;
    expect(mxnDefault.taxCents).toBe(72_000);
    expect(checkoutTaxConfigFromEnv()).toEqual({ mxnRate: 0.16, usdMode: "none" });
    expect(checkoutTaxConfigFromEnv({ TAX_MODE_MXN: "8%", TAX_MODE_USD: "none" })).toEqual({ mxnRate: 0.08, usdMode: "none" });
    expect(() => checkoutTaxConfigFromEnv({ TAX_MODE_MXN: "200%" })).toThrow("invalid_tax_mode_mxn");
    expect(() => checkoutTaxConfigFromEnv({ TAX_MODE_USD: "invalid" })).toThrow("invalid_tax_mode_usd");
  });
});
