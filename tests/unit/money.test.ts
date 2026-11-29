import { describe, expect, it } from "vitest";
import { applyRateCents, roundRatioHalfUp, toCents } from "@/lib/checkout/money";

describe("money helpers", () => {
  it("rounds decimal currency amounts to cents using half-up", () => {
    expect(toCents(1.005)).toBe(101);
    expect(toCents(1.0049)).toBe(100);
    expect(toCents(0)).toBe(0);
  });

  it("rounds exact half-cent ties away from zero", () => {
    expect(roundRatioHalfUp(1, 2)).toBe(1);
    expect(roundRatioHalfUp(-1, 2)).toBe(-1);
    expect(roundRatioHalfUp(1, 3)).toBe(0);
  });

  it("applies MXN VAT once in integer cents at edge values", () => {
    expect(applyRateCents(3, 0.16)).toBe(0);
    expect(applyRateCents(4, 0.16)).toBe(1);
    expect(applyRateCents(150_000, 0.16)).toBe(24_000);
  });
});
