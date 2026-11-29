import { describe, expect, it } from "vitest";
import { isValidAbaRouting, isValidClabe } from "@/lib/checkout/validators";

function syntheticClabe(firstSeventeen: string): string {
  const weights = [3, 7, 1] as const;
  const sum = [...firstSeventeen].reduce((total, digit, index) => total + (Number(digit) * weights[index % 3]) % 10, 0);
  return `${firstSeventeen}${(10 - (sum % 10)) % 10}`;
}

function syntheticAba(firstEight: string): string {
  const weights = [3, 7, 1] as const;
  const sum = [...firstEight].reduce((total, digit, index) => total + Number(digit) * weights[index % 3], 0);
  return `${firstEight}${(10 - (sum % 10)) % 10}`;
}

describe("synthetic bank checksum validation", () => {
  it("validates CLABE MOD 10 and rejects malformed/checksum-invalid values", () => {
    const valid = syntheticClabe("01234567890123456");
    expect(isValidClabe(valid)).toBe(true);
    expect(isValidClabe(`${valid.slice(0, 17)}${(Number(valid[17]) + 1) % 10}`)).toBe(false);
    expect(isValidClabe(valid.slice(1))).toBe(false);
    expect(isValidClabe("12345678901234567x")).toBe(false);
  });

  it("validates ABA 3-7-1 checksum and rejects malformed/checksum-invalid values", () => {
    const valid = syntheticAba("12345678");
    expect(isValidAbaRouting(valid)).toBe(true);
    expect(isValidAbaRouting(`${valid.slice(0, 8)}${(Number(valid[8]) + 1) % 10}`)).toBe(false);
    expect(isValidAbaRouting(valid.slice(1))).toBe(false);
    expect(isValidAbaRouting("12345678x")).toBe(false);
  });
});
