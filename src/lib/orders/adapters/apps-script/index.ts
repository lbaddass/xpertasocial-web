import type { NewOrder, Order, OrderEvent, OrderStatus, OrderStore, ProofMetadata, QuoteTerms } from "../../types";

/** Typed placeholder only. It deliberately performs no network request in Phase 2A. */
export class AppsScriptOrderStore implements OrderStore {
  constructor(readonly endpoint: string | undefined) {}
  private unavailable(): never { throw new Error("apps_script_store_not_implemented"); }
  async create(order: NewOrder): Promise<Order> { void order; return this.unavailable(); }
  async getById(orderId: string): Promise<Order | null> { void orderId; return this.unavailable(); }
  async getByTokenHash(tokenHash: string): Promise<Order | null> { void tokenHash; return this.unavailable(); }
  async getByCode(code: string): Promise<Order | null> { void code; return this.unavailable(); }
  async hasReference(reference: string): Promise<boolean> { void reference; return this.unavailable(); }
  async appendEvent(event: OrderEvent): Promise<void> { void event; return this.unavailable(); }
  async transition(orderId: string, next: OrderStatus, at: string, eventType?: string): Promise<Order> { void [orderId, next, at, eventType]; return this.unavailable(); }
  async saveQuote(orderId: string, quote: QuoteTerms, at: string): Promise<Order> { void [orderId, quote, at]; return this.unavailable(); }
  async recordMilestone(orderId: string, milestone: string, at: string): Promise<Order> { void [orderId, milestone, at]; return this.unavailable(); }
  async attachProof(orderId: string, proof: ProofMetadata, at: string): Promise<Order> { void [orderId, proof, at]; return this.unavailable(); }
  async listDue(now: string, limit?: number): Promise<Order[]> { void [now, limit]; return this.unavailable(); }
}
