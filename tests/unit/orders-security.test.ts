import { describe, expect, it } from "vitest";
import { constantTimeEqual, hexToBytes, sha256Hex } from "@/lib/orders/crypto";
import { createOrderToken, isOrderTokenWellFormed, createOrderCode, createPaymentReference } from "@/lib/orders/tokens";
import { signBody, verifySignedBody } from "@/lib/orders/hmac";
import { InMemoryReplayStore } from "@/lib/orders/adapters/memory";

describe("order capability tokens", () => {
  it("generates a 256-bit base64url token and exposes only its SHA-256 digest to storage code", async () => {
    const { token, tokenHash } = await createOrderToken();
    expect(token.length).toBeGreaterThan(21);
    expect(isOrderTokenWellFormed(token)).toBe(true);
    expect(tokenHash).toBe(await sha256Hex(token));
    expect(tokenHash).not.toContain(token);
  });

  it("uses stable code and seven-digit reference formats", () => {
    expect(createOrderCode(new Date("2026-11-05T00:00:00Z"), 12)).toBe("XS-2611-0012");
    expect(createPaymentReference(new Uint8Array([0, 0, 0, 7]))).toBe("0000007");
  });

  it("compares hashes without early exit", () => {
    expect(constantTimeEqual(hexToBytes("aabb"), hexToBytes("aabb"))).toBe(true);
    expect(constantTimeEqual(hexToBytes("aabb"), hexToBytes("aabc"))).toBe(false);
  });
});

describe("HMAC request signatures", () => {
  it("verifies signed bodies once, rejects replays and manipulated bodies", async () => {
    const now = 1_800_000_000;
    const timestamp = now;
    const nonce = "0123456789abcdef0123456789abcdef";
    const body = JSON.stringify({ timestamp, nonce, order: "XS-2611-1234" });
    const signature = await signBody("synthetic-test-secret", timestamp, nonce, body);
    const replayStore = new InMemoryReplayStore();
    const options = { secret: "synthetic-test-secret", signature, timestamp, nonce, body, now: now * 1000, replayStore };
    expect(await verifySignedBody(options)).toBe(true);
    expect(await verifySignedBody(options)).toBe(false);
    expect(await verifySignedBody({ ...options, body: body.replace("1234", "4321"), replayStore: new InMemoryReplayStore() })).toBe(false);
    expect(await verifySignedBody({ ...options, timestamp: timestamp - 301, replayStore: new InMemoryReplayStore() })).toBe(false);
  });
});
