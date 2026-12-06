import { randomBytes, toBase64Url, sha256Hex } from "./crypto";

export async function createOrderToken(): Promise<{ token: string; tokenHash: string }> {
  const token = toBase64Url(randomBytes(32));
  return { token, tokenHash: await sha256Hex(token) };
}

export function isOrderTokenWellFormed(token: string): boolean {
  try {
    const bytes = Uint8Array.from(atob(token.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - token.length % 4) % 4)), (c) => c.charCodeAt(0));
    return bytes.length >= 16 && /^[A-Za-z0-9_-]+$/.test(token);
  } catch {
    return false;
  }
}

export function createOrderCode(date: Date, suffix: number): string {
  const year = String(date.getUTCFullYear()).slice(-2);
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `XS-${year}${month}-${String(suffix).padStart(4, "0")}`;
}

export function createPaymentReference(random?: Uint8Array): string {
  const bytes = random ?? randomBytes(4);
  const value = ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
  return String(value % 10_000_000).padStart(7, "0");
}
