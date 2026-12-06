import { constantTimeEqual, hexToBytes } from "./crypto";
import type { ReplayStore } from "./types";

const encoder = new TextEncoder();
const toleranceSeconds = 5 * 60;

export async function signBody(secret: string, timestamp: number, nonce: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${nonce}.${body}`));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifySignedBody(options: {
  secret: string;
  signature: string;
  timestamp: number;
  nonce: string;
  body: string;
  now?: number;
  replayStore: ReplayStore;
}): Promise<boolean> {
  const now = Math.floor((options.now ?? Date.now()) / 1000);
  if (!Number.isSafeInteger(options.timestamp) || Math.abs(now - options.timestamp) > toleranceSeconds) return false;
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(options.nonce)) return false;
  try {
    const envelope = JSON.parse(options.body) as { timestamp?: unknown; nonce?: unknown };
    if (envelope.timestamp !== options.timestamp || envelope.nonce !== options.nonce) return false;
  } catch {
    return false;
  }
  const expected = hexToBytes(await signBody(options.secret, options.timestamp, options.nonce, options.body));
  const actual = hexToBytes(options.signature);
  if (actual.length !== 32 || !constantTimeEqual(expected, actual)) return false;
  return options.replayStore.consume(options.nonce, new Date((options.timestamp + toleranceSeconds) * 1000).toISOString());
}
