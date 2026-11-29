import { describe, expect, it } from "vitest";
import { checkoutCatalog, resolveCatalogSku } from "@/config/catalog";

const expectedSkus = [
  "diagnostic-call", "audit-amazon", "audit-google", "audit-seo-ai",
  "amazon-arranque", "amazon-crecimiento", "amazon-escala", "amazon-dsp", "amazon-audit", "amazon-listing",
  "google-essential", "google-performance", "google-advanced", "google-account", "google-conversions", "google-ga4", "google-remarketing", "google-kit",
  "web-landing-express", "web-landing-pro", "web-catalog", "web-catalog-interactive", "web-corporate", "web-shopify", "web-nextjs", "web-ecommerce-advanced", "web-custom", "web-maintenance",
  "seo-audit", "seo-ai-audit", "seo-local", "seo-setup", "seo-geo-aeo-initial", "seo-monthly",
  "system-presence", "system-capture", "system-search", "system-ecommerce", "system-integral", "amazon-vendor-system",
];

describe("checkout catalog invariants", () => {
  it("exposes the 40 audited products with unique stable SKUs", () => {
    const skus = checkoutCatalog.map((product) => product.sku);
    expect(skus).toHaveLength(40);
    expect(new Set(skus).size).toBe(40);
    expect([...skus].sort()).toEqual([...expectedSkus].sort());
  });

  it("keeps the audited checkout classifications", () => {
    const available = checkoutCatalog.filter((product) => product.checkout.available);
    const payNow = available.filter((product) => product.checkout.mode === "pay_now");
    const quote = available.filter((product) => product.checkout.mode === "quote");
    const noCart = checkoutCatalog.filter((product) => !product.checkout.available && !product.checkout.alias);
    const aliases = checkoutCatalog.filter((product) => product.checkout.alias);

    expect(payNow).toHaveLength(10); // 9 direct purchase SKUs + conditional maintenance.
    expect(payNow.filter((product) => product.checkout.conditional).map((product) => product.sku)).toEqual(["web-maintenance"]);
    expect(quote).toHaveLength(28);
    expect(noCart.map((product) => product.sku)).toEqual(["diagnostic-call"]);
    expect(aliases.map((product) => product.sku)).toEqual(["amazon-audit"]);
  });

  it("resolves the public Amazon audit alias only for checkout", () => {
    expect(resolveCatalogSku("amazon-audit")).toBe("audit-amazon");
    expect(resolveCatalogSku("diagnostic-call")).toBeNull();
  });
});
