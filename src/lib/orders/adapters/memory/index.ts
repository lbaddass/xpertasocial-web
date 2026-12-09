import { assertTransition } from "../../state";
import type {
  EmailBudgetCategory, EmailBudgetCounter, IdempotencyStore, NewOrder, Order, OrderEvent, OrderProof,
  OrderStatus, OrderStore, ProofMetadata, ProofStorage, QuoteTerms, RateLimitStore, ReplayStore,
} from "../../types";

export class InMemoryOrderStore implements OrderStore {
  private readonly orders = new Map<string, Order>();
  private readonly byTokenHash = new Map<string, string>();
  private readonly events: OrderEvent[] = [];

  async create(input: NewOrder): Promise<Order> {
    if (this.byTokenHash.has(input.tokenHash)) throw new Error("duplicate_token_hash");
    if ([...this.orders.values()].some((order) => order.code === input.code)) throw new Error("duplicate_code");
    if ([...this.orders.values()].some((order) => order.reference === input.reference)) throw new Error("duplicate_reference");
    const now = new Date().toISOString();
    const order: Order = { ...structuredClone(input), id: crypto.randomUUID(), proofs: input.proofs ?? [], completedMilestones: input.completedMilestones ?? [], createdAt: now, updatedAt: now };
    this.orders.set(order.id, order);
    this.byTokenHash.set(order.tokenHash, order.id);
    this.events.push({ id: crypto.randomUUID(), orderId: order.id, type: "order_created", at: now, metadata: { status: order.status, currencies: order.pricing.orders.map((item) => item.currency).join(",") } });
    return structuredClone(order);
  }

  async getByTokenHash(tokenHash: string): Promise<Order | null> {
    const id = this.byTokenHash.get(tokenHash);
    return id ? structuredClone(this.orders.get(id) ?? null) : null;
  }

  async getById(orderId: string): Promise<Order | null> {
    const order = this.orders.get(orderId);
    return order ? structuredClone(order) : null;
  }

  async getByCode(code: string): Promise<Order | null> {
    const order = [...this.orders.values()].find((candidate) => candidate.code === code);
    return order ? structuredClone(order) : null;
  }

  async hasReference(reference: string): Promise<boolean> {
    return [...this.orders.values()].some((order) => order.reference === reference);
  }

  async appendEvent(event: OrderEvent): Promise<void> {
    this.events.push(structuredClone(event));
  }

  async transition(orderId: string, next: OrderStatus, at: string, eventType = "order_transition"): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("order_not_found");
    assertTransition(order.status, next);
    const updated = { ...order, status: next, updatedAt: at };
    this.orders.set(orderId, updated);
    this.events.push({ id: crypto.randomUUID(), orderId, type: eventType, at, metadata: { from: order.status, to: next } });
    return structuredClone(updated);
  }

  async saveQuote(orderId: string, quote: QuoteTerms, at: string): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("order_not_found");
    assertTransition(order.status, "cotizacion_enviada");
    const updated: Order = { ...order, quote: structuredClone(quote), status: "cotizacion_enviada", updatedAt: at };
    this.orders.set(orderId, updated);
    this.events.push({ id: crypto.randomUUID(), orderId, type: "quote_sent", at, metadata: { amountCents: quote.finalAmountCents, currency: quote.currency, depositPct: quote.depositPct, eta: quote.eta, scope: quote.scope } });
    return structuredClone(updated);
  }

  async recordMilestone(orderId: string, milestone: string, at: string): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("order_not_found");
    if (!["pagado", "onboarding", "activo"].includes(order.status)) throw new Error("milestone_not_allowed");
    if (order.completedMilestones?.includes(milestone)) throw new Error("milestone_already_advanced");
    const updated: Order = { ...order, completedMilestones: [...(order.completedMilestones ?? []), milestone], updatedAt: at };
    this.orders.set(orderId, updated);
    this.events.push({ id: crypto.randomUUID(), orderId, type: "milestone_advanced", at, metadata: { milestone } });
    return structuredClone(updated);
  }

  async attachProof(orderId: string, proof: ProofMetadata, at: string): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("order_not_found");
    if (order.status !== "esperando_pago") throw new Error("proof_not_allowed");
    const updated: Order = { ...order, status: "comprobante_recibido", proofs: [...order.proofs, { ...proof, id: crypto.randomUUID(), createdAt: at } as OrderProof], updatedAt: at };
    this.orders.set(orderId, updated);
    this.events.push({ id: crypto.randomUUID(), orderId, type: "proof_received", at, metadata: { proofId: updated.proofs.at(-1)?.id ?? "" } });
    return structuredClone(updated);
  }

  async listDue(now: string, limit = 100): Promise<Order[]> {
    return [...this.orders.values()]
      .filter((order) => order.expiresAt <= now && !["vencido", "cancelado", "completado"].includes(order.status))
      .slice(0, limit)
      .map((order) => structuredClone(order));
  }

  getEventsForTest(orderId: string): OrderEvent[] {
    return this.events.filter((event) => event.orderId === orderId).map((event) => structuredClone(event));
  }
}

type IdempotencyEntry = { bodyHash: string; expiresAt: string; response?: string };
export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly entries = new Map<string, IdempotencyEntry>();
  async claim(key: string, bodyHash: string, expiresAt: string): Promise<"claimed" | "same" | "conflict"> {
    const existing = this.entries.get(key);
    if (existing && Date.parse(existing.expiresAt) > Date.now()) return existing.bodyHash === bodyHash ? "same" : "conflict";
    this.entries.set(key, { bodyHash, expiresAt });
    return "claimed";
  }
  async complete(key: string, response: string): Promise<void> {
    const entry = this.entries.get(key);
    if (entry) this.entries.set(key, { ...entry, response });
  }
  async getResponse(key: string, bodyHash: string): Promise<string | null> {
    const entry = this.entries.get(key);
    return entry?.bodyHash === bodyHash && Date.parse(entry.expiresAt) > Date.now() ? entry.response ?? null : null;
  }
}

export class InMemoryReplayStore implements ReplayStore {
  private readonly nonces = new Map<string, string>();
  async consume(nonce: string, expiresAt: string): Promise<boolean> {
    for (const [key, expiry] of this.nonces) if (Date.parse(expiry) <= Date.now()) this.nonces.delete(key);
    if (this.nonces.has(nonce)) return false;
    this.nonces.set(nonce, expiresAt);
    return true;
  }
}

export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly windows = new Map<string, { startedAt: number; count: number }>();
  async limit(key: string, max: number, windowSeconds: number): Promise<boolean> {
    const now = Date.now();
    const current = this.windows.get(key);
    if (!current || now - current.startedAt >= windowSeconds * 1000) {
      this.windows.set(key, { startedAt: now, count: 1 });
      return true;
    }
    if (current.count >= max) return false;
    current.count += 1;
    return true;
  }
}

export class InMemoryProofStorage implements ProofStorage {
  private readonly files = new Map<string, { bytes: Uint8Array; contentType: OrderProof["mediaType"] }>();
  async put(key: string, body: Uint8Array, contentType: OrderProof["mediaType"]): Promise<void> {
    this.files.set(key, { bytes: body.slice(), contentType });
  }
  async get(key: string): Promise<Uint8Array | null> {
    return this.files.get(key)?.bytes.slice() ?? null;
  }
  async delete(key: string): Promise<void> { this.files.delete(key); }
  getContentType(key: string): OrderProof["mediaType"] | null { return this.files.get(key)?.contentType ?? null; }
}

export class InMemoryEmailBudgetCounter implements EmailBudgetCounter {
  private readonly used = new Map<string, number>();
  async consume(category: EmailBudgetCategory, day: string, limit: number): Promise<boolean> {
    const key = `${day}:${category}`;
    const current = this.used.get(key) ?? 0;
    if (current >= limit) return false;
    this.used.set(key, current + 1);
    return true;
  }
}
