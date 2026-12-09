import { describe, expect, it, vi } from "vitest";
import { getOrderRuntime } from "@/lib/orders/adapters/runtime-env";
import { enforceOrderRateLimit } from "@/lib/orders/adapters/rate-limit";

describe("order runtime fail-closed selection", () => {
  it("assumes production when APP_ENV is absent and refuses memory storage", () => {
    expect(getOrderRuntime({ ORDERS_STORE: "memory" })).toBeNull();
    expect(getOrderRuntime({ APP_ENV: "production", ORDERS_STORE: "memory" })).toBeNull();
  });

  it("allows memory storage only when explicitly selected outside production", () => {
    expect(getOrderRuntime({ APP_ENV: "development", ORDERS_STORE: "memory" })?.store).toBeTruthy();
    expect(getOrderRuntime({ APP_ENV: "test", ORDERS_STORE: "memory" })?.store).toBeTruthy();
  });

  it("uses log email and split daily budgets unless Resend is explicitly enabled", () => {
    const defaults = getOrderRuntime({ APP_ENV: "test", ORDERS_STORE: "memory" });
    expect(defaults?.email.name).toBe("log");
    expect(defaults?.dailyEmailBudget).toEqual({ orders: 80, leads: 20 });
    const resend = getOrderRuntime({ APP_ENV: "test", ORDERS_STORE: "memory", RESEND_EMAIL_ENABLED: "true", RESEND_API_KEY: "synthetic-key", RESEND_FROM: "Xperta <test@example.invalid>" });
    expect(resend?.email.name).toBe("resend");
  });

  it("does not silently select a store when checkout lacks a real backend", () => {
    expect(getOrderRuntime({ APP_ENV: "production", ORDERS_STORE: "" })).toBeNull();
    expect(getOrderRuntime({ APP_ENV: "production", ORDERS_STORE: "apps-script" })?.store).toBeTruthy();
  });
});

describe("order rate limiting", () => {
  const request = new Request("https://preview.example.invalid/api/orders", { method: "POST", headers: { "cf-connecting-ip": "192.0.2.10" } });
  it("fails closed in production if Upstash credentials are missing", async () => {
    await expect(enforceOrderRateLimit(request, { APP_ENV: "production", ORDERS_STORE: "d1" }, "create")).rejects.toThrow("service_unavailable");
  });

  it("uses Upstash over HTTPS, hashes the address, and rejects an exceeded window", async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json([{ result: 31 }, { result: 1 }]));
    await expect(enforceOrderRateLimit(request, { APP_ENV: "production", ORDERS_STORE: "d1", UPSTASH_REDIS_REST_URL: "https://redis.example.invalid", UPSTASH_REDIS_REST_TOKEN: "synthetic-token" }, "create", fetcher)).rejects.toThrow("rate_limited");
    const [url, init] = fetcher.mock.calls[0] as [URL, RequestInit];
    expect(url.href).toBe("https://redis.example.invalid/pipeline");
    expect(init.body).not.toContain("192.0.2.10");
    expect(init.body).toContain("INCR");
  });

  it("uses memory limiting only for explicitly selected non-production memory mode", async () => {
    await expect(enforceOrderRateLimit(request, { APP_ENV: "test", ORDERS_STORE: "memory" }, "create")).resolves.toBeUndefined();
  });
});
