import type { CartPricingResult, CartLineInput } from "@/lib/checkout/pricing";

export type OrderStatus =
  | "solicitud"
  | "cotizacion_enviada"
  | "esperando_pago"
  | "comprobante_recibido"
  | "pagado"
  | "onboarding"
  | "activo"
  | "completado"
  | "vencido"
  | "cancelado";

export type OrderEvent = {
  id: string;
  orderId: string;
  type: string;
  at: string;
  metadata?: Record<string, string | number | boolean | null>;
};

export type OrderCustomer = {
  name: string;
  email: string;
  whatsapp: string;
  company: string;
};

export type OrderProof = {
  id: string;
  key: string;
  mediaType: "application/pdf" | "image/jpeg" | "image/png";
  size: number;
  createdAt: string;
};

export type Order = {
  id: string;
  code: string;
  reference: string;
  tokenHash: string;
  status: OrderStatus;
  customer: OrderCustomer;
  cart: CartLineInput[];
  pricing: CartPricingResult;
  quote?: QuoteTerms;
  completedMilestones?: string[];
  proofs: OrderProof[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
};

export type QuoteTerms = {
  finalAmountCents: number;
  currency: "MXN" | "USD";
  scope: string;
  eta: string;
  depositPct: number;
};

export type NewOrder = Omit<Order, "id" | "createdAt" | "updatedAt" | "proofs"> & { proofs?: OrderProof[] };

export type BankDetails = {
  MXN?: { beneficiary: string; bank: string; clabe: string };
  USD?: { beneficiary: string; bank: string; routing: string; account: string; swift?: string; beneficiaryAddress?: string };
};

export type PublicOrderDto = {
  code: string;
  reference: string;
  status: OrderStatus;
  customer: Pick<OrderCustomer, "name" | "company">;
  pricing: CartPricingResult;
  createdAt: string;
  expiresAt: string;
  proofs: Array<Pick<OrderProof, "id" | "mediaType" | "size" | "createdAt">>;
  bankDetails?: BankDetails;
};

export type ProofMetadata = Omit<OrderProof, "id" | "createdAt">;

export interface OrderStore {
  create(order: NewOrder): Promise<Order>;
  getById(orderId: string): Promise<Order | null>;
  getByTokenHash(tokenHash: string): Promise<Order | null>;
  getByCode(code: string): Promise<Order | null>;
  hasReference(reference: string): Promise<boolean>;
  appendEvent(event: OrderEvent): Promise<void>;
  transition(orderId: string, next: OrderStatus, at: string, eventType?: string): Promise<Order>;
  saveQuote(orderId: string, quote: QuoteTerms, at: string): Promise<Order>;
  recordMilestone(orderId: string, milestone: string, at: string): Promise<Order>;
  attachProof(orderId: string, proof: ProofMetadata, at: string): Promise<Order>;
  listDue(now: string, limit?: number): Promise<Order[]>;
}

export interface IdempotencyStore {
  claim(key: string, bodyHash: string, expiresAt: string): Promise<"claimed" | "same" | "conflict">;
  complete(key: string, response: string): Promise<void>;
  getResponse(key: string, bodyHash: string): Promise<string | null>;
}

export interface ReplayStore {
  consume(nonce: string, expiresAt: string): Promise<boolean>;
}

export interface RateLimitStore {
  limit(key: string, max: number, windowSeconds: number): Promise<boolean>;
}

export interface ProofStorage {
  put(key: string, body: Uint8Array, contentType: OrderProof["mediaType"]): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
}

export interface OrderEmailMessage {
  kind: "order_confirmation";
  to: string;
  code: string;
  amountSummary: string;
  link: string;
}

export interface QuoteEmailMessage {
  kind: "quote";
  to: string;
  code: string;
  quote: QuoteTerms;
  link: string;
}

export type EmailMessage = OrderEmailMessage | QuoteEmailMessage;

export type EmailBudgetCategory = "orders" | "leads";
export type DailyEmailBudget = Readonly<Record<EmailBudgetCategory, number>>;

export interface EmailBudgetCounter {
  consume(category: EmailBudgetCategory, day: string, limit: number): Promise<boolean>;
}

export interface EmailProvider {
  readonly name: "log" | "resend";
  send(message: EmailMessage): Promise<void>;
}
