import { assertTransition } from "../../state";
import type { IdempotencyStore, NewOrder, Order, OrderEvent, OrderStatus, OrderStore, ProofMetadata, QuoteTerms, ReplayStore } from "../../types";

export interface D1Result<T = unknown> { results?: T[]; success?: boolean; meta?: { changes?: number }; }
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
export interface D1Database { prepare(sql: string): D1Statement; batch<T = unknown>(statements: D1Statement[]): Promise<D1Result<T>[]>; }

export class D1OrderStore implements OrderStore {
  constructor(private readonly db: D1Database) {}

  async create(input: NewOrder): Promise<Order> {
    const now = new Date().toISOString();
    const order: Order = { ...input, id: crypto.randomUUID(), proofs: input.proofs ?? [], completedMilestones: input.completedMilestones ?? [], createdAt: now, updatedAt: now };
    const statements: D1Statement[] = [this.db.prepare(`INSERT INTO orders (id, code, reference, token_hash, status, payload, created_at, updated_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(order.id, order.code, order.reference, order.tokenHash, order.status, JSON.stringify(order), now, now, order.expiresAt)];
    statements.push(this.db.prepare("INSERT INTO order_events (id, order_id, event_type, at, metadata_json) VALUES (?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), order.id, "order_created", now, JSON.stringify({ status: order.status, currencies: order.pricing.orders.map((item) => item.currency).join(",") })));
    const items = order.pricing.orders.flatMap((pricedOrder) => pricedOrder.lines.map((line) => ({
      id: crypto.randomUUID(), order_id: order.id, sku: line.sku, quantity: line.qty, currency: pricedOrder.currency, mode: pricedOrder.mode,
      unit_cents: line.unitCents, amount_cents: line.lineCents, credit_cents: line.creditCents, metadata_json: JSON.stringify({ binding: line.binding, creditPending: line.creditPending }),
    })));
    const schedule = order.pricing.orders.flatMap((pricedOrder) => pricedOrder.charges.map((charge) => ({
      id: crypto.randomUUID(), order_id: order.id, sku: charge.sku, currency: pricedOrder.currency, installment: charge.installment,
      offset_months: charge.offsetMonths, amount_cents: charge.amountCents, due_type: charge.due,
    })));
    const milestones = order.pricing.orders.flatMap((pricedOrder) => pricedOrder.projectSplit ? [
      { id: crypto.randomUUID(), order_id: order.id, name: "initial", percent: pricedOrder.projectSplit.depositPercent, amount_cents: null, due_type: "today" },
      { id: crypto.randomUUID(), order_id: order.id, name: "delivery", percent: pricedOrder.projectSplit.balancePercent, amount_cents: null, due_type: "at_delivery" },
    ] : []);
    const chunk = <T,>(rows: T[], size: number): T[][] => Array.from({ length: Math.ceil(rows.length / size) }, (_, index) => rows.slice(index * size, (index + 1) * size));
    for (const batch of chunk(items, 10)) {
      const values = batch.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(",");
      statements.push(this.db.prepare(`INSERT INTO order_items (id, order_id, sku, quantity, currency, mode, unit_cents, amount_cents, credit_cents, metadata_json) VALUES ${values}`)
        .bind(...batch.flatMap((row) => [row.id, row.order_id, row.sku, row.quantity, row.currency, row.mode, row.unit_cents, row.amount_cents, row.credit_cents, row.metadata_json])));
    }
    for (const batch of chunk(schedule, 10)) {
      const values = batch.map(() => "(?, ?, ?, ?, ?, ?, ?, ?)").join(",");
      statements.push(this.db.prepare(`INSERT INTO billing_schedule (id, order_id, sku, currency, installment, offset_months, amount_cents, due_type) VALUES ${values}`)
        .bind(...batch.flatMap((row) => [row.id, row.order_id, row.sku, row.currency, row.installment, row.offset_months, row.amount_cents, row.due_type])));
    }
    if (milestones.length) {
      const values = milestones.map(() => "(?, ?, ?, ?, ?, ?)").join(",");
      statements.push(this.db.prepare(`INSERT INTO milestones (id, order_id, name, percent, amount_cents, due_type) VALUES ${values}`)
        .bind(...milestones.flatMap((row) => [row.id, row.order_id, row.name, row.percent, row.amount_cents, row.due_type])));
    }
    await this.db.batch(statements);
    return order;
  }

  async getByTokenHash(tokenHash: string): Promise<Order | null> {
    const row = await this.db.prepare("SELECT payload FROM orders WHERE token_hash = ?").bind(tokenHash).first<{ payload: string }>();
    return row ? JSON.parse(row.payload) as Order : null;
  }

  async getById(orderId: string): Promise<Order | null> {
    const row = await this.db.prepare("SELECT payload FROM orders WHERE id = ?").bind(orderId).first<{ payload: string }>();
    return row ? JSON.parse(row.payload) as Order : null;
  }

  async getByCode(code: string): Promise<Order | null> {
    const row = await this.db.prepare("SELECT payload FROM orders WHERE code = ?").bind(code).first<{ payload: string }>();
    return row ? JSON.parse(row.payload) as Order : null;
  }

  async hasReference(reference: string): Promise<boolean> {
    return Boolean(await this.db.prepare("SELECT 1 AS found FROM orders WHERE reference = ? LIMIT 1").bind(reference).first());
  }

  async appendEvent(event: OrderEvent): Promise<void> {
    await this.db.prepare("INSERT INTO order_events (id, order_id, event_type, at, metadata_json) VALUES (?, ?, ?, ?, ?)")
      .bind(event.id, event.orderId, event.type, event.at, JSON.stringify(event.metadata ?? {})).run();
  }

  async transition(orderId: string, next: OrderStatus, at: string, eventType = "order_transition"): Promise<Order> {
    const row = await this.db.prepare("SELECT payload, status FROM orders WHERE id = ?").bind(orderId).first<{ payload: string; status: OrderStatus }>();
    if (!row) throw new Error("order_not_found");
    assertTransition(row.status, next);
    const order = { ...(JSON.parse(row.payload) as Order), status: next, updatedAt: at };
    const result = await this.db.batch([
      this.db.prepare("UPDATE orders SET status = ?, payload = ?, updated_at = ? WHERE id = ? AND status = ?")
        .bind(next, JSON.stringify(order), at, orderId, row.status),
      this.db.prepare("INSERT INTO order_events (id, order_id, event_type, at, metadata_json) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = ?)")
        .bind(crypto.randomUUID(), orderId, eventType, at, JSON.stringify({ from: row.status, to: next }), orderId, next),
    ]);
    if (result[0]?.meta?.changes !== 1 || result[1]?.meta?.changes !== 1) throw new Error("concurrent_order_transition");
    return order;
  }

  async saveQuote(orderId: string, quote: QuoteTerms, at: string): Promise<Order> {
    const row = await this.db.prepare("SELECT payload, status FROM orders WHERE id = ?").bind(orderId).first<{ payload: string; status: OrderStatus }>();
    if (!row) throw new Error("order_not_found");
    assertTransition(row.status, "cotizacion_enviada");
    const order = { ...(JSON.parse(row.payload) as Order), quote, status: "cotizacion_enviada" as const, updatedAt: at };
    const eventId = crypto.randomUUID();
    const result = await this.db.batch([
      this.db.prepare("UPDATE orders SET status = ?, payload = ?, updated_at = ? WHERE id = ? AND status = ?")
        .bind(order.status, JSON.stringify(order), at, orderId, row.status),
      this.db.prepare("INSERT INTO order_events (id, order_id, event_type, at, metadata_json) SELECT ?, ?, 'quote_sent', ?, ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'cotizacion_enviada' AND updated_at = ?) AND NOT EXISTS (SELECT 1 FROM order_events WHERE order_id = ? AND event_type = 'quote_sent' AND at = ?)")
        .bind(eventId, orderId, at, JSON.stringify({ amountCents: quote.finalAmountCents, currency: quote.currency, depositPct: quote.depositPct, eta: quote.eta, scope: quote.scope }), orderId, at, orderId, at),
    ]);
    if (result[0]?.meta?.changes !== 1 || result[1]?.meta?.changes !== 1) throw new Error("concurrent_order_transition");
    return order;
  }

  async recordMilestone(orderId: string, milestone: string, at: string): Promise<Order> {
    const row = await this.db.prepare("SELECT payload, status FROM orders WHERE id = ?").bind(orderId).first<{ payload: string; status: OrderStatus }>();
    if (!row) throw new Error("order_not_found");
    if (!["pagado", "onboarding", "activo"].includes(row.status)) throw new Error("milestone_not_allowed");
    const previous = JSON.parse(row.payload) as Order;
    if (previous.completedMilestones?.includes(milestone)) throw new Error("milestone_already_advanced");
    const order = { ...previous, completedMilestones: [...(previous.completedMilestones ?? []), milestone], updatedAt: at };
    const payload = JSON.stringify(order);
    const eventId = crypto.randomUUID();
    const result = await this.db.batch([
      this.db.prepare("UPDATE orders SET payload = ?, updated_at = ? WHERE id = ? AND status = ? AND payload = ?")
        .bind(payload, at, orderId, row.status, row.payload),
      this.db.prepare("INSERT INTO order_events (id, order_id, event_type, at, metadata_json) SELECT ?, ?, 'milestone_advanced', ?, ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND payload = ?) AND NOT EXISTS (SELECT 1 FROM order_events WHERE order_id = ? AND event_type = 'milestone_advanced' AND json_extract(metadata_json, '$.milestone') = ?)")
        .bind(eventId, orderId, at, JSON.stringify({ milestone }), orderId, payload, orderId, milestone),
    ]);
    if (result[0]?.meta?.changes !== 1 || result[1]?.meta?.changes !== 1) throw new Error("concurrent_milestone_update");
    return order;
  }

  async attachProof(orderId: string, proof: ProofMetadata, at: string): Promise<Order> {
    const row = await this.db.prepare("SELECT payload, status FROM orders WHERE id = ?").bind(orderId).first<{ payload: string; status: OrderStatus }>();
    if (!row) throw new Error("order_not_found");
    if (row.status !== "esperando_pago") throw new Error("proof_not_allowed");
    const order = JSON.parse(row.payload) as Order;
    const proofId = crypto.randomUUID();
    const next: Order = { ...order, status: "comprobante_recibido", proofs: [...order.proofs, { ...proof, id: proofId, createdAt: at }], updatedAt: at };
    const result = await this.db.batch([
      this.db.prepare("UPDATE orders SET status = ?, payload = ?, updated_at = ? WHERE id = ? AND status = 'esperando_pago'")
        .bind(next.status, JSON.stringify(next), at, orderId),
      this.db.prepare("INSERT INTO proofs (id, order_id, storage_key, media_type, size_bytes, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'comprobante_recibido')")
        .bind(proofId, orderId, proof.key, proof.mediaType, proof.size, at, orderId),
      this.db.prepare("INSERT INTO order_events (id, order_id, event_type, at, metadata_json) SELECT ?, ?, 'proof_received', ?, ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'comprobante_recibido')")
        .bind(crypto.randomUUID(), orderId, at, JSON.stringify({ proofId }), orderId),
    ]);
    if (result[0]?.meta?.changes !== 1 || result[1]?.meta?.changes !== 1 || result[2]?.meta?.changes !== 1) throw new Error("concurrent_order_transition");
    return next;
  }

  async listDue(now: string, limit = 100): Promise<Order[]> {
    const result = await this.db.prepare("SELECT payload FROM orders WHERE expires_at <= ? AND status NOT IN ('vencido','cancelado','completado') ORDER BY expires_at LIMIT ?")
      .bind(now, Math.max(1, Math.min(500, limit))).all<{ payload: string }>();
    return (result.results ?? []).map((row) => JSON.parse(row.payload) as Order);
  }
}

export class D1IdempotencyStore implements IdempotencyStore {
  constructor(private readonly db: D1Database) {}
  async claim(key: string, bodyHash: string, expiresAt: string): Promise<"claimed" | "same" | "conflict"> {
    const now = new Date().toISOString();
    const result = await this.db.prepare(`INSERT INTO idempotency_keys (key, body_hash, expires_at, response_json)
      VALUES (?, ?, ?, NULL) ON CONFLICT(key) DO UPDATE SET body_hash = excluded.body_hash, expires_at = excluded.expires_at, response_json = NULL
      WHERE idempotency_keys.expires_at <= ?`).bind(key, bodyHash, expiresAt, now).run();
    if (result.meta?.changes === 1) return "claimed";
    const row = await this.db.prepare("SELECT body_hash FROM idempotency_keys WHERE key = ? AND expires_at > ?").bind(key, now).first<{ body_hash: string }>();
    if (!row) return "claimed";
    return row.body_hash === bodyHash ? "same" : "conflict";
  }
  async complete(key: string, response: string): Promise<void> {
    await this.db.prepare("UPDATE idempotency_keys SET response_json = ? WHERE key = ?").bind(response, key).run();
  }
  async getResponse(key: string, bodyHash: string): Promise<string | null> {
    const row = await this.db.prepare("SELECT response_json FROM idempotency_keys WHERE key = ? AND body_hash = ? AND expires_at > ?")
      .bind(key, bodyHash, new Date().toISOString()).first<{ response_json: string | null }>();
    return row?.response_json ?? null;
  }
}

export class D1ReplayStore implements ReplayStore {
  constructor(private readonly db: D1Database) {}
  async consume(nonce: string, expiresAt: string): Promise<boolean> {
    const now = new Date().toISOString();
    const result = await this.db.prepare(`INSERT INTO replay_nonces (nonce, expires_at) VALUES (?, ?)
      ON CONFLICT(nonce) DO UPDATE SET expires_at = excluded.expires_at WHERE replay_nonces.expires_at <= ?`).bind(nonce, expiresAt, now).run();
    return result.meta?.changes === 1;
  }
}
