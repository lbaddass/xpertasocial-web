import { randomBytes, toBase64Url, hexToBytes } from "./crypto";
import { constantTimeEqual } from "./crypto";
import { OrderRequestError } from "./errors";
import type { OrderProof } from "./types";

export const MAX_PROOF_BYTES = 3 * 1024 * 1024;
export const MAX_PROOF_REQUEST_BYTES = 4_499_999;

export async function validateProofFile(file: File): Promise<{ bytes: Uint8Array; mediaType: OrderProof["mediaType"] }> {
  if (file.size <= 0 || file.size > MAX_PROOF_BYTES) throw new OrderRequestError(413, "proof_too_large");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  const isPng = bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => bytes[i] === v);
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isPdf) return { bytes, mediaType: "application/pdf" };
  if (isPng) return { bytes, mediaType: "image/png" };
  if (isJpeg) return { bytes, mediaType: "image/jpeg" };
  throw new OrderRequestError(415, "unsupported_proof_type");
}

export function createProofKey(): string {
  return `proofs/${toBase64Url(randomBytes(24))}`;
}

export async function signProofDownload(key: string, expires: number, secret: string): Promise<string> {
  const data = new TextEncoder().encode(`${key}.${expires}`);
  const cryptoKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, data);
  const hex = Array.from(new Uint8Array(signature), (value) => value.toString(16).padStart(2, "0")).join("");
  return hex;
}

export async function verifyProofDownload(key: string, expires: number, signature: string, secret: string, now = Date.now()): Promise<boolean> {
  if (!Number.isSafeInteger(expires) || expires < Math.floor(now / 1000) || expires > Math.floor(now / 1000) + 300) return false;
  const expected = hexToBytes(await signProofDownload(key, expires, secret));
  const actual = hexToBytes(signature);
  return actual.length === expected.length && constantTimeEqual(expected, actual);
}
