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

export function taxRateForCurrency(currency: Currency, usdMode: BankTaxMode = CHECKOUT_DEFAULTS.taxUsdMode): number {
  if (currency === "MXN") return CHECKOUT_DEFAULTS.taxMxnRate;
  return usdMode === "mxn_rate" ? CHECKOUT_DEFAULTS.taxMxnRate : 0;
}
