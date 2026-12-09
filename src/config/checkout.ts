import type { Currency } from "./catalog";

export const CHECKOUT_DEFAULTS = {
  expiryHours: 72,
  taxMxnRate: 0.16,
  taxUsdMode: "none" as const,
  billingUpfrontMonths: 1,
  projectDepositPercent: 50,
  auditCreditValidityDays: 30,
};

export type CartConflictRule = {
  parentSku: string;
  includedSkus: readonly string[];
  severity: "blocking" | "notice";
};

/** La selección del paquete absorbe las líneas que ya forman parte de su alcance. */
export const CART_CONFLICTS: readonly CartConflictRule[] = [
  { parentSku: "audit-seo-ai", includedSkus: ["seo-audit", "seo-ai-audit"], severity: "blocking" },
  {
    parentSku: "system-capture",
    includedSkus: ["google-kit", "google-account", "google-conversions", "google-ga4", "google-remarketing"],
    severity: "blocking",
  },
  { parentSku: "google-kit", includedSkus: ["google-account", "google-conversions", "google-ga4", "google-remarketing"], severity: "blocking" },
  { parentSku: "system-search", includedSkus: ["seo-audit"], severity: "blocking" },
];

/** Se ofrecen como complemento, pero no se suman como si fueran paquetes independientes. */
export const SOFT_OVERLAPS: readonly CartConflictRule[] = [
  {
    parentSku: "web-project",
    includedSkus: ["system-presence", "system-capture", "system-ecommerce", "system-integral"],
    severity: "notice",
  },
];

/** web-custom queda fuera: agrupa migración, CRM y API y no asegura que exista un sitio que mantener. */
export const WEB_PROJECT_SKUS = [
  "web-landing-express",
  "web-landing-pro",
  "web-catalog",
  "web-catalog-interactive",
  "web-corporate",
  "web-shopify",
  "web-nextjs",
  "web-ecommerce-advanced",
  "system-presence",
  "system-capture",
  "system-ecommerce",
  "system-integral",
] as const;

export const GOOGLE_KIT_PART_SKUS = [
  "google-account",
  "google-conversions",
  "google-ga4",
  "google-remarketing",
] as const;

export const GOOGLE_KIT_SKU = "google-kit";

export const AUDIT_CREDIT_ELIGIBILITY: Readonly<Record<string, readonly string[]>> = {
  "audit-amazon": ["amazon-arranque", "amazon-crecimiento", "amazon-escala"],
  "audit-google": ["google-essential", "google-performance", "google-advanced"],
  "audit-seo-ai": ["seo-monthly", "system-search"],
  "seo-audit": ["seo-monthly", "system-search"],
  "seo-ai-audit": ["seo-monthly", "system-search"],
  "seo-local": ["seo-monthly", "system-search"],
  "seo-setup": ["seo-monthly", "system-search"],
  "seo-geo-aeo-initial": ["seo-monthly", "system-search"],
};

export type BankTaxMode = "none" | "mxn_rate";

export type CheckoutTaxConfig = Readonly<{ mxnRate: number; usdMode: BankTaxMode }>;

/** Resolves the tax policy for a runtime without coupling pricing to Node or a platform API. */
export function checkoutTaxConfigFromEnv(env: { TAX_MODE_MXN?: string; TAX_MODE_USD?: string } = {}): CheckoutTaxConfig {
  const rawMxn = env.TAX_MODE_MXN?.trim().toLowerCase();
  let mxnRate = CHECKOUT_DEFAULTS.taxMxnRate;
  if (rawMxn) {
    if (rawMxn === "none") mxnRate = 0;
    else {
      const numeric = Number(rawMxn.endsWith("%") ? rawMxn.slice(0, -1) : rawMxn);
      const rate = rawMxn.endsWith("%") || numeric > 1 ? numeric / 100 : numeric;
      if (!Number.isFinite(rate) || rate < 0 || rate > 1) throw new Error("invalid_tax_mode_mxn");
      mxnRate = rate;
    }
  }

  const usdMode = (env.TAX_MODE_USD?.trim().toLowerCase() || CHECKOUT_DEFAULTS.taxUsdMode) as BankTaxMode;
  if (usdMode !== "none" && usdMode !== "mxn_rate") throw new Error("invalid_tax_mode_usd");
  return { mxnRate, usdMode };
}

export function taxRateForCurrency(
  currency: Currency,
  config: CheckoutTaxConfig = { mxnRate: CHECKOUT_DEFAULTS.taxMxnRate, usdMode: CHECKOUT_DEFAULTS.taxUsdMode },
): number {
  if (currency === "MXN") return config.mxnRate;
  return config.usdMode === "mxn_rate" ? config.mxnRate : 0;
}
