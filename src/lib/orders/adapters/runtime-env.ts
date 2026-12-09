import { D1Database, D1IdempotencyStore, D1OrderStore, D1ReplayStore } from "./d1";
import { AppsScriptOrderStore } from "./apps-script";
import { InMemoryEmailBudgetCounter, InMemoryIdempotencyStore, InMemoryOrderStore, InMemoryProofStorage, InMemoryReplayStore } from "./memory";
import { createEmailProvider } from "../email";
import { getDailyEmailBudget } from "../email-budget";
import type { EmailProvider, IdempotencyStore, OrderStore, ProofStorage, ReplayStore } from "../types";

export type RuntimeEnv = {
  APP_ENV?: string;
  NEXT_PUBLIC_CHECKOUT_ENABLED?: string;
  TAX_MODE_MXN?: string;
  TAX_MODE_USD?: string;
  ORDERS_STORE?: string;
  ORDERS_APPS_SCRIPT_URL?: string;
  ORDERS_HMAC_SECRET?: string;
  ORDERS_D1_DATABASE?: D1Database;
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  RESEND_EMAIL_ENABLED?: string;
  DAILY_ORDER_EMAIL_BUDGET?: string;
  DAILY_LEAD_EMAIL_BUDGET?: string;
  BANK_MXN_BENEFICIARY?: string;
  BANK_MXN_BANK?: string;
  BANK_MXN_CLABE?: string;
  BANK_USD_BENEFICIARY?: string;
  BANK_USD_BANK?: string;
  BANK_USD_ROUTING?: string;
  BANK_USD_ACCOUNT?: string;
  BANK_USD_SWIFT?: string;
  BANK_USD_BENEFICIARY_ADDRESS?: string;
  CHECKOUT_ORIGINS?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  PROOF_SIGNING_SECRET?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
};

/** The sole platform environment access point; adapters bridge Node env and Worker bindings here. */
export function getRuntimeEnv(): RuntimeEnv {
  const bindings = (globalThis as typeof globalThis & { env?: RuntimeEnv }).env ?? {};
  const nodeEnv = typeof process !== "undefined" ? process.env : {};
  return { ...nodeEnv, ...bindings };
}

const memoryRuntime = {
  orders: new InMemoryOrderStore(),
  idempotency: new InMemoryIdempotencyStore(),
  replay: new InMemoryReplayStore(),
  proofs: new InMemoryProofStorage(),
  emailBudgetCounter: new InMemoryEmailBudgetCounter(),
};

export type OrderRuntime = {
  store: OrderStore;
  idempotency: IdempotencyStore;
  replay: ReplayStore;
  proofs: ProofStorage;
  email: EmailProvider;
  emailBudgetCounter: InMemoryEmailBudgetCounter;
  dailyEmailBudget: ReturnType<typeof getDailyEmailBudget>;
};

function emailRuntime(env: RuntimeEnv) {
  return {
    email: createEmailProvider({ resendEnabled: env.RESEND_EMAIL_ENABLED, apiKey: env.RESEND_API_KEY, from: env.RESEND_FROM }),
    emailBudgetCounter: memoryRuntime.emailBudgetCounter,
    dailyEmailBudget: getDailyEmailBudget(env),
  };
}

export function getOrderRuntime(env = getRuntimeEnv()): OrderRuntime | null {
  const appEnv = env.APP_ENV ?? "production";
  const storeKind = env.ORDERS_STORE;
  if (storeKind === "memory" && appEnv !== "production") return {
    store: memoryRuntime.orders,
    idempotency: memoryRuntime.idempotency,
    replay: memoryRuntime.replay,
    proofs: memoryRuntime.proofs,
    ...emailRuntime(env),
  };
  if (storeKind === "d1" && env.ORDERS_D1_DATABASE) {
    return {
      ...memoryRuntime,
      ...emailRuntime(env),
      store: new D1OrderStore(env.ORDERS_D1_DATABASE),
      idempotency: new D1IdempotencyStore(env.ORDERS_D1_DATABASE),
      replay: new D1ReplayStore(env.ORDERS_D1_DATABASE),
    };
  }
  if (storeKind === "apps-script") {
    const store = new AppsScriptOrderStore(env.ORDERS_APPS_SCRIPT_URL);
    return { ...memoryRuntime, ...emailRuntime(env), store };
  }
  return null;
}
