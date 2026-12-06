import { describe, expect, it } from "vitest";
import { assertTransition, canTransition } from "@/lib/orders/state";

describe("order state machine", () => {
  it("allows only the declared forward workflow and terminal outcomes", () => {
    expect(canTransition("solicitud", "cotizacion_enviada")).toBe(true);
    expect(canTransition("cotizacion_enviada", "esperando_pago")).toBe(true);
    expect(canTransition("esperando_pago", "comprobante_recibido")).toBe(true);
    expect(canTransition("comprobante_recibido", "pagado")).toBe(true);
    expect(canTransition("pagado", "onboarding")).toBe(true);
    expect(canTransition("onboarding", "activo")).toBe(true);
    expect(canTransition("activo", "completado")).toBe(true);
    expect(canTransition("esperando_pago", "vencido")).toBe(true);
    expect(canTransition("esperando_pago", "cancelado")).toBe(true);
    expect(canTransition("completado", "activo")).toBe(false);
    expect(canTransition("vencido", "esperando_pago")).toBe(false);
    expect(canTransition("cancelado", "pagado")).toBe(false);
  });

  it("rejects invalid transitions with a typed error", () => {
    expect(() => assertTransition("solicitud", "pagado")).toThrow("Invalid order transition");
  });
});
