import { describe, expect, it, vi } from "vitest";
import { priceCart } from "@/lib/checkout/pricing";
import { toPublicOrderDto } from "@/lib/orders/dto";
import { orderEmailHtml, ResendEmailProvider } from "@/lib/orders/email";
import { createOrderRecord, sendOrderNotification } from "@/lib/orders/service";
import { InMemoryOrderStore } from "@/lib/orders/adapters/memory";
import type { Order } from "@/lib/orders/types";

const pricing = priceCart([{ sku: "google-essential" }], { now: new Date("2026-12-05T00:00:00Z") });
const makeOrder = (status: Order["status"]): Order => ({
  id: "order-test", code: "XS-2612-0001", reference: "0000001", tokenHash: "a".repeat(64), status,
  customer: { name: "Synthetic User", company: "Example Ltd", email: "test@example.invalid", whatsapp: "+5215555555555" },
  cart: [{ sku: "google-essential" }], pricing, proofs: [], createdAt: "2026-12-05T00:00:00Z", updatedAt: "2026-12-05T00:00:00Z", expiresAt: "2026-12-08T00:00:00Z",
});

describe("public order DTO bank data policy", () => {
  const env = { BANK_MXN_BENEFICIARY: "Synthetic", BANK_MXN_BANK: "Test Bank", BANK_MXN_CLABE: "012345678901234568" };
  it("reveals validated bank details only while payment is pending or proof is under review", () => {
    for (const status of ["solicitud", "cotizacion_enviada", "vencido", "cancelado"] as const) {
      expect(toPublicOrderDto(makeOrder(status), env).bankDetails).toBeUndefined();
    }
    expect(toPublicOrderDto(makeOrder("esperando_pago"), env).bankDetails?.MXN?.clabe).toBe("012345678901234568");
    expect(toPublicOrderDto(makeOrder("comprobante_recibido"), env).bankDetails?.MXN?.clabe).toBe("012345678901234568");
  });

  it("omits bank details when validation fails and omits email, WhatsApp and token hash", () => {
    const dto = toPublicOrderDto(makeOrder("esperando_pago"), { ...env, BANK_MXN_CLABE: "111111111111111111" });
    const text = JSON.stringify(dto);
    expect(dto.bankDetails).toBeUndefined();
    expect(text).not.toContain("example.invalid");
    expect(text).not.toContain("5555555555");
    expect(text).not.toContain("a".repeat(64));
  });
});

describe("email adapter", () => {
  it("formats only code, amount and link, and calls the Resend REST API through fetch", async () => {
    const html = orderEmailHtml({ to: "x@example.invalid", code: "XS-2612-0001", amountSummary: "MXN 1,234.00", link: "https://example.invalid/order" });
    expect(html).toContain("XS-2612-0001");
    expect(html).toContain("MXN 1,234.00");
    expect(html).not.toContain("CLABE");
    const fetcher = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    const provider = new ResendEmailProvider("synthetic-test-key", "Xperta <test@example.invalid>", fetcher);
    await provider.send({ kind: "order_confirmation", to: "x@example.invalid", code: "XS-2612-0001", amountSummary: "MXN 1.00", link: "https://example.invalid/order" });
    expect(fetcher).toHaveBeenCalledWith("https://api.resend.com/emails", expect.objectContaining({ method: "POST" }));
  });

  it("records email_failed without PII if a provider errors", async () => {
    const store = new InMemoryOrderStore();
    const { order } = await createOrderRecord({ store, customer: { name: "Synthetic", company: "Test", email: "test@example.invalid", whatsapp: "+5215555555555" }, cart: [{ sku: "google-essential" }] });
    const sent = await sendOrderNotification(store, order, { name: "log", send: async () => { throw new Error("synthetic failure"); } });
    expect(sent).toBe(false);
    const event = store.getEventsForTest(order.id).at(-1);
    expect(event?.type).toBe("email_failed");
    expect(JSON.stringify(event)).not.toContain("example.invalid");
  });
});
