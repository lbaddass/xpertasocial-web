import { expect, test } from "@playwright/test";
import { verifyTurnstile } from "../../src/lib/contact/turnstile";
import {
  canBypassTurnstileForTesting,
  evaluateDelivery,
  isConfirmedLeadDelivery,
  isHoneypotFilled,
  safeDeliveryErrorCode,
  sanitizeReferrer,
} from "../../src/lib/leads/policy";

test("honeypot is suppressed and cannot be treated as confirmed Lead delivery", () => {
  expect(isHoneypotFilled("bot-value")).toBe(true);
  expect(isHoneypotFilled("")).toBe(false);
  expect(isConfirmedLeadDelivery({ ok: true, delivered: false, suppressed: true })).toBe(false);
  expect(isConfirmedLeadDelivery({ ok: true, id: "generic-ok" })).toBe(false);
});

test("partial delivery succeeds when a durable destination confirms", () => {
  expect(evaluateDelivery([
    { name: "hubspot", durable: true, status: "rejected" },
    { name: "webhook", durable: true, status: "fulfilled" },
  ], false, { production: true, logMode: false })).toEqual({
    delivered: true,
    durable: ["webhook"],
    failed: ["hubspot"],
    notified: false,
  });
});

test("delivery failure stays false when no destination confirms", () => {
  expect(evaluateDelivery([
    { name: "hubspot", durable: true, status: "rejected" },
    { name: "webhook", durable: true, status: "rejected" },
  ], false, { production: true, logMode: false }).delivered).toBe(false);
});

test("log mode is only an explicit local simulation, never production delivery", () => {
  const result = [{ name: "log", durable: false, status: "fulfilled" as const }];
  expect(evaluateDelivery(result, false, { production: false, logMode: true }).delivered).toBe(true);
  expect(evaluateDelivery(result, false, { production: true, logMode: true }).delivered).toBe(false);
  expect(evaluateDelivery(result, false, { production: false, logMode: false }).delivered).toBe(false);
});

test("referrer keeps only origin and route", () => {
  expect(sanitizeReferrer("https://ads.example.test/campaign/page?email=a%40b.test&fbclid=abc#form"))
    .toBe("https://ads.example.test/campaign/page");
  expect(sanitizeReferrer("javascript:alert(1)")).toBeUndefined();
});

test("Turnstile bypass requires an explicit local or preview test mode", () => {
  expect(canBypassTurnstileForTesting({ enabled: false, nodeEnv: "development" })).toBe(false);
  expect(canBypassTurnstileForTesting({ enabled: true, nodeEnv: "development" })).toBe(true);
  expect(canBypassTurnstileForTesting({ enabled: true, nodeEnv: "production", vercelEnv: "preview" })).toBe(true);
  expect(canBypassTurnstileForTesting({ enabled: true, nodeEnv: "production", vercelEnv: "production" })).toBe(false);
});

test("missing Turnstile secret fails closed without the explicit test mode", async () => {
  const previous = {
    secret: process.env.TURNSTILE_SECRET_KEY,
    testMode: process.env.TURNSTILE_TEST_MODE,
    nodeEnv: process.env.NODE_ENV,
    vercelEnv: process.env.VERCEL_ENV,
  };
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.TURNSTILE_TEST_MODE;
  process.env.NODE_ENV = "production";
  delete process.env.VERCEL_ENV;
  try {
    expect(await verifyTurnstile("test-token")).toBe(false);
  } finally {
    if (previous.secret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = previous.secret;
    if (previous.testMode === undefined) delete process.env.TURNSTILE_TEST_MODE;
    else process.env.TURNSTILE_TEST_MODE = previous.testMode;
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous.nodeEnv;
    if (previous.vercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previous.vercelEnv;
  }
});

test("delivery error code excludes provider detail text", () => {
  expect(safeDeliveryErrorCode(new Error("HubSpot 502: contact email alice@example.test"))).toBe("http_502");
  expect(safeDeliveryErrorCode(new Error("Private response with a person name"))).toBe("provider_error");
});
