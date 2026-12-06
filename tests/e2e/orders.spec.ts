import { expect, test, type Page } from "@playwright/test";

const fakeOrder = {
  code: "XS-2612-0001", reference: "0123456", status: "cotizacion_enviada",
  customer: { name: "Synthetic Visitor", company: "Example Ltd" },
  pricing: { orders: [{ currency: "MXN", mode: "quote", totalCents: null }] },
  proofs: [], createdAt: "2026-12-05T00:00:00Z", expiresAt: "2026-12-08T00:00:00Z",
};

async function openSite(page: Page) { await page.goto("/"); }

test.describe("checkout transport contract with a simulated backend", () => {
  test("creates and consults an order using the header capability", async ({ page }) => {
    await openSite(page);
    const stored = { ...fakeOrder, status: "solicitud" };
    const token = "simulated-base64url-capability-token";
    await page.route("**/api/orders", async (route) => route.fulfill({ status: 201, headers: { "X-Order-Token": token, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }, json: stored }));
    await page.route("**/api/order", async (route) => {
      if (route.request().headers()["x-order-token"] !== token) return route.fulfill({ status: 404, json: { error: "order_not_found" } });
      return route.fulfill({ status: 200, headers: { "Cache-Control": "no-store" }, json: stored });
    });
    const result = await page.evaluate(async () => {
      const created = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": "e2e-create-order-001" }, body: JSON.stringify({ synthetic: true }) });
      const capability = created.headers.get("X-Order-Token");
      const queried = await fetch("/api/order", { headers: { "X-Order-Token": capability ?? "" } });
      return { created: created.status, policy: created.headers.get("Referrer-Policy"), queried: queried.status, body: await queried.json() };
    });
    expect(result.created).toBe(201);
    expect(result.policy).toBe("no-referrer");
    expect(result.queried).toBe(200);
    expect(result.body.code).toBe(fakeOrder.code);
  });

  test("accepts a sent quote and rejects an invalid token", async ({ page }) => {
    await openSite(page);
    let current = { ...fakeOrder };
    await page.route("**/api/order/accept", async (route) => {
      if (route.request().headers()["x-order-token"] !== "simulated-valid-token") return route.fulfill({ status: 404, json: { error: "order_not_found" } });
      current = { ...current, status: "esperando_pago" };
      return route.fulfill({ status: 200, headers: { "Cache-Control": "no-store" }, json: current });
    });
    const result = await page.evaluate(async () => {
      const post = async (token: string) => fetch("/api/order/accept", { method: "POST", headers: { "Content-Type": "application/json", "X-Order-Token": token, "Idempotency-Key": `e2e-accept-${token}` }, body: JSON.stringify({ turnstileToken: "mock-pass" }) });
      const accepted = await post("simulated-valid-token");
      const invalid = await post("not-a-token");
      return { accepted: accepted.status, acceptedBody: await accepted.json(), invalid: invalid.status };
    });
    expect(result.accepted).toBe(200);
    expect(result.acceptedBody.status).toBe("esperando_pago");
    expect(result.invalid).toBe(404);
  });

  test("returns one result for an idempotent retry and conflicts if the body changes", async ({ page }) => {
    await openSite(page);
    const seen = new Map<string, string>();
    await page.route("**/api/orders", async (route) => {
      const key = route.request().headers()["idempotency-key"] ?? "";
      const body = route.request().postData() ?? "";
      const prior = seen.get(key);
      if (prior && prior !== body) return route.fulfill({ status: 409, json: { error: "idempotency_conflict" } });
      seen.set(key, body);
      return route.fulfill({ status: prior ? 200 : 201, headers: prior ? {} : { "X-Order-Token": "simulated-once-token" }, json: fakeOrder });
    });
    const result = await page.evaluate(async () => {
      const send = (company: string) => fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": "e2e-same-key-0001" }, body: JSON.stringify({ company }) });
      const first = await send("Example Ltd");
      const second = await send("Example Ltd");
      const conflict = await send("Changed Ltd");
      return [first.status, second.status, conflict.status];
    });
    expect(result).toEqual([201, 200, 409]);
  });
});
