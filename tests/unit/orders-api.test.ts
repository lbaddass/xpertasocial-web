import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as createOrder } from "@/app/api/orders/route";
import { GET as getOrder } from "@/app/api/order/route";
import { POST as acceptQuote } from "@/app/api/order/accept/route";
import { POST as uploadProof } from "@/app/api/order/proof/route";
import { getOrderRuntime } from "@/lib/orders/adapters/runtime-env";
import { sha256Hex } from "@/lib/orders/crypto";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function setupEnv(overrides: Record<string, string> = {}) {
  vi.stubEnv("APP_ENV", "test");
  vi.stubEnv("ORDERS_STORE", "memory");
  vi.stubEnv("NEXT_PUBLIC_CHECKOUT_ENABLED", "true");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "synthetic-turnstile-secret");
  vi.stubEnv("BANK_MXN_BENEFICIARY", "Synthetic test only");
  vi.stubEnv("BANK_MXN_BANK", "Synthetic Bank");
  vi.stubEnv("BANK_MXN_CLABE", "012345678901234568");
  for (const [key, value] of Object.entries(overrides)) vi.stubEnv(key, value);
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ success: true })));
}

function orderBody(sku = "google-essential") {
  return { customer: { name: "Synthetic User", company: "Example Ltd", email: "user@example.invalid", whatsapp: "+52 155 5555 5555" }, cart: [{ sku }], turnstileToken: "synthetic-pass" };
}

function createRequest(body: unknown, key = `idem-${crypto.randomUUID()}`) {
  return new Request("http://localhost/api/orders", { method: "POST", headers: { origin: "http://localhost", "content-type": "application/json", "idempotency-key": key }, body: JSON.stringify(body) });
}

describe("order API create and read", () => {
  it("fails closed if checkout has no real store in production", async () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("ORDERS_STORE", "memory");
    vi.stubEnv("NEXT_PUBLIC_CHECKOUT_ENABLED", "true");
    const response = await createOrder(createRequest(orderBody()));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "service_unavailable" });
  });

  it("hides routes when the public checkout flag is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_CHECKOUT_ENABLED", "false");
    const response = await createOrder(createRequest(orderBody()));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("creates from SKU and quantity, returns token only in header, and supports header-only lookup", async () => {
    setupEnv();
    const response = await createOrder(createRequest(orderBody()));
    expect(response.status).toBe(201);
    const token = response.headers.get("x-order-token");
    expect(token).toBeTruthy();
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    const dto = await response.json();
    expect(dto.status).toBe("esperando_pago");
    expect(dto.pricing.orders[0].totalCents).toBe(348_000);
    expect(JSON.stringify(dto)).not.toContain("user@example.invalid");
    expect(dto.bankDetails?.MXN?.clabe).toBe("012345678901234568");

    const read = await getOrder(new Request("http://localhost/api/order", { headers: { "x-order-token": token! } }));
    expect(read.status).toBe(200);
    expect((await read.json()).code).toBe(dto.code);
    const runtime = getOrderRuntime({ APP_ENV: "test", ORDERS_STORE: "memory" })!;
    const stored = await runtime.store.getByTokenHash(await sha256Hex(token!));
    expect(stored?.customer.email).toBe("user@example.invalid");
    expect(stored?.customer.whatsapp).toBe("+5215555555555");
    expect(read.headers.get("cache-control")).toContain("no-store");
    expect(await getOrder(new Request("http://localhost/api/order", { headers: { "x-order-token": "invalid" } })).then((r) => r.status)).toBe(401);
  });

  it("rejects foreign origins, invalid carts, and a missing Turnstile secret", async () => {
    setupEnv();
    const foreign = new Request("http://localhost/api/orders", { method: "POST", headers: { origin: "https://attacker.invalid", "content-type": "application/json" }, body: JSON.stringify(orderBody()) });
    expect((await createOrder(foreign)).status).toBe(403);
    expect((await createOrder(createRequest({ ...orderBody(), cart: [] }))).status).toBe(422);
    expect((await createOrder(createRequest({ ...orderBody(), cart: [{ sku: "google-essential", priceCents: 1 }] }))).status).toBe(422);
    expect((await createOrder(createRequest({ ...orderBody(), customer: { ...orderBody().customer, whatsapp: "--------" } }))).status).toBe(422);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    expect((await createOrder(createRequest(orderBody()))).status).toBe(503);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "synthetic-turnstile-secret");
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ success: false })));
    expect((await createOrder(createRequest(orderBody()))).status).toBe(403);
  });

  it("reuses idempotent results without storing or reissuing the raw token, and conflicts on changed bodies", async () => {
    setupEnv();
    const key = `idem-${crypto.randomUUID()}`;
    const first = await createOrder(createRequest(orderBody(), key));
    const firstDto = await first.json();
    const token = first.headers.get("x-order-token");
    const replay = await createOrder(createRequest(orderBody(), key));
    expect(replay.status, await replay.clone().text()).toBe(200);
    expect((await replay.json()).code).toBe(firstDto.code);
    expect(replay.headers.get("x-order-token")).toBeNull();
    const changed = await createOrder(createRequest(orderBody("google-performance"), key));
    expect(changed.status).toBe(409);
    expect(token).toBeTruthy();
  });
});

describe("quote acceptance and proof upload", () => {
  it("accepts only an explicitly sent quote using the X-Order-Token header", async () => {
    setupEnv();
    const created = await createOrder(createRequest(orderBody("web-custom")));
    const token = created.headers.get("x-order-token")!;
    const dto = await created.json();
    expect(dto.status).toBe("solicitud");
    const runtime = getOrderRuntime({ APP_ENV: "test", ORDERS_STORE: "memory" })!;
    const order = await runtime.store.getByTokenHash(await sha256Hex(token));
    await runtime.store.transition(order!.id, "cotizacion_enviada", new Date().toISOString());

    const response = await acceptQuote(new Request("http://localhost/api/order/accept", {
      method: "POST", headers: { origin: "http://localhost", "content-type": "application/json", "x-order-token": token, "idempotency-key": `accept-${crypto.randomUUID()}` },
      body: JSON.stringify({ turnstileToken: "synthetic-pass" }),
    }));
    expect(response.status, await response.clone().text()).toBe(200);
    expect((await response.json()).status).toBe("esperando_pago");
  });

  it("stores only magic-byte-verified proof files and reveals the bank while proof is pending", async () => {
    setupEnv();
    const created = await createOrder(createRequest(orderBody()));
    const token = created.headers.get("x-order-token")!;
    const form = new FormData();
    form.set("turnstileToken", "synthetic-pass");
    form.set("file", new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])], "receipt.png", { type: "image/png" }));
    const request = new Request("http://localhost/api/order/proof", { method: "POST", headers: { origin: "http://localhost", "x-order-token": token, "idempotency-key": `proof-${crypto.randomUUID()}` }, body: form });
    const response = await uploadProof(request);
    expect(response.status, await response.clone().text()).toBe(201);
    const dto = await response.json();
    expect(dto.status).toBe("comprobante_recibido");
    expect(dto.proofs[0].mediaType).toBe("application/pdf");
    expect(dto.bankDetails.MXN.clabe).toBe("012345678901234568");
  });
});
