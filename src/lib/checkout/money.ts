/** Converts a non-negative currency amount to cents, rounding half-up. */
export function toCents(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("Amount must be a finite non-negative number");
  const cents = amount * 100;
  return Math.floor(cents + 0.5 + Number.EPSILON * Math.max(1, Math.abs(cents)));
}

/** Integer ratio rounded half-up; ties are rounded away from zero. */
export function roundRatioHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError("Expected safe integers and a positive denominator");
  }
  const sign = Math.sign(numerator);
  return sign * Math.floor((Math.abs(numerator) * 2 + denominator) / (denominator * 2));
}

export function applyRateCents(amountCents: number, rate: number): number {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0 || !Number.isFinite(rate) || rate < 0) {
    throw new RangeError("Expected non-negative cents and rate");
  }
  const denominator = 1_000_000;
  const rateNumerator = Math.round(rate * denominator);
  return roundRatioHalfUp(amountCents * rateNumerator, denominator);
}
