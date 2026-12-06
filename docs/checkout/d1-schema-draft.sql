-- Draft only. Do not apply until Phase 2B approval and database review.
-- All monetary values are integer minor units (cents); no floating-point money.
PRAGMA foreign_keys = ON;

CREATE TABLE orders (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL,
  reference TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE UNIQUE INDEX orders_token_hash_uq ON orders(token_hash);
CREATE UNIQUE INDEX orders_code_uq ON orders(code);
CREATE UNIQUE INDEX orders_reference_uq ON orders(reference);
CREATE INDEX orders_due_idx ON orders(status, expires_at);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  currency TEXT NOT NULL CHECK(currency IN ('MXN','USD')),
  mode TEXT NOT NULL CHECK(mode IN ('pay_now','quote')),
  unit_cents INTEGER,
  amount_cents INTEGER,
  credit_cents INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX order_items_order_idx ON order_items(order_id);

CREATE TABLE order_events (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  event_type TEXT NOT NULL,
  at TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX order_events_order_time_idx ON order_events(order_id, at);
CREATE TRIGGER order_events_no_update BEFORE UPDATE ON order_events BEGIN SELECT RAISE(ABORT, 'order_events are append-only'); END;
CREATE TRIGGER order_events_no_delete BEFORE DELETE ON order_events BEGIN SELECT RAISE(ABORT, 'order_events are append-only'); END;

-- Rows mirror only charges returned by src/lib/checkout/pricing.ts.
-- This table does not authorize new payment schedules or installment behavior.
CREATE TABLE billing_schedule (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  sku TEXT NOT NULL,
  currency TEXT NOT NULL CHECK(currency IN ('MXN','USD')),
  installment INTEGER NOT NULL,
  offset_months INTEGER NOT NULL,
  amount_cents INTEGER,
  due_type TEXT NOT NULL CHECK(due_type IN ('today','scheduled','at_delivery')),
  UNIQUE(order_id, sku, installment)
);
CREATE INDEX billing_schedule_due_idx ON billing_schedule(due_type, offset_months);

CREATE TABLE milestones (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  name TEXT NOT NULL,
  percent INTEGER NOT NULL CHECK(percent BETWEEN 0 AND 100),
  amount_cents INTEGER,
  due_type TEXT NOT NULL CHECK(due_type IN ('today','at_delivery'))
);
CREATE INDEX milestones_order_idx ON milestones(order_id);

-- Actual received payments only; this is a ledger and does not create installment plans.
CREATE TABLE payments (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  currency TEXT NOT NULL CHECK(currency IN ('MXN','USD')),
  amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
  received_at TEXT NOT NULL,
  reference TEXT,
  status TEXT NOT NULL CHECK(status IN ('reported','verified','rejected'))
);
CREATE INDEX payments_order_idx ON payments(order_id, received_at);

CREATE TABLE proofs (
  id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  storage_key TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK(media_type IN ('application/pdf','image/jpeg','image/png')),
  size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 3145728),
  created_at TEXT NOT NULL
);
CREATE INDEX proofs_order_idx ON proofs(order_id, created_at);

CREATE TABLE idempotency_keys (
  key TEXT PRIMARY KEY NOT NULL,
  body_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  response_json TEXT
);
CREATE INDEX idempotency_expiry_idx ON idempotency_keys(expires_at);

CREATE TABLE replay_nonces (
  nonce TEXT PRIMARY KEY NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX replay_expiry_idx ON replay_nonces(expires_at);

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  at TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX audit_log_entity_time_idx ON audit_log(entity_type, entity_id, at);
CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
