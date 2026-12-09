import {
  checkoutCatalog,
  resolveCatalogSku,
  type CheckoutMode,
  type Currency,
  type Plan,
  type Price,
} from "@/config/catalog";
import {
  AUDIT_CREDIT_ELIGIBILITY,
  CHECKOUT_DEFAULTS,
  CART_CONFLICTS,
  GOOGLE_KIT_PART_SKUS,
  GOOGLE_KIT_SKU,
  SOFT_OVERLAPS,
  WEB_PROJECT_SKUS,
  taxRateForCurrency,
  type CheckoutTaxConfig,
} from "@/config/checkout";
import { applyRateCents, toCents } from "./money";

export type CartLineInput = { sku: string; qty?: number };
export type AuditCredit = {
  id: string;
  auditSku: string;
  currency: Currency;
  amountCents: number;
  paidAt: Date | string;
  consumedAt?: Date | string | null;
};

export type CartNotice = {
  code: string;
  message: string;
  sku?: string;
  relatedSku?: string;
  amountCents?: number;
};

export type PricedCartLine = {
  sku: string;
  qty: number;
  product: Plan;
  currency: Currency;
  binding: boolean;
  unitCents: number | null;
  lineCents: number | null;
  indicativeCents: number | null;
  creditCents: number;
  creditPending: boolean;
};

export type AppliedCredit = { creditId: string; auditSku: string; amountCents: number };
export type CreditAdjustmentLine = { sku: string; auditSku: string; amountCents: number; installment: 1 };
export type ScheduledCharge = {
  sku: string;
  installment: number;
  offsetMonths: number;
  amountCents: number | null;
  due: "today" | "scheduled" | "at_delivery";
};

export type CheckoutOrder = {
  currency: Currency;
  mode: CheckoutMode;
  groupId?: string;
  lines: PricedCartLine[];
  subtotalCents: number | null;
  creditCents: number;
  taxBaseCents: number | null;
  taxCents: number | null;
  totalCents: number | null;
  indicativeFrom: { amountCents: number; binding: false } | null;
  appliedCredits: AppliedCredit[];
  creditLines: CreditAdjustmentLine[];
  pendingCreditIds: string[];
  charges: ScheduledCharge[];
  projectSplit: { depositPercent: 50; balancePercent: 50; finalAmountCents: null } | null;
};

export type CartPricingResult = {
  orders: CheckoutOrder[];
  notices: CartNotice[];
  errors: CartNotice[];
  savingsCents: number;
};

const productsBySku = new Map(checkoutCatalog.map((product) => [product.sku, product]));
const projectSkuSet = new Set<string>(WEB_PROJECT_SKUS);
const includedRules = CART_CONFLICTS;

function priceCurrency(price: Price): Currency | null {
  return price.kind === "fixed" || price.kind === "from" || price.kind === "range" ? price.currency : null;
}

function lowerBoundCents(price: Price): number | null {
  if (price.kind === "fixed" || price.kind === "from") return toCents(price.amount);
  if (price.kind === "range") return toCents(price.min);
  return null;
}

function dateMs(value: Date | string): number {
  return value instanceof Date ? value.getTime() : Date.parse(value);
}

function validCredits(credits: readonly AuditCredit[], now: Date): AuditCredit[] {
  const ttl = CHECKOUT_DEFAULTS.auditCreditValidityDays * 24 * 60 * 60 * 1000;
  const seen = new Set<string>();
  return credits.filter((credit) => {
    if (!credit.id || seen.has(credit.id) || credit.consumedAt || credit.amountCents <= 0) return false;
    seen.add(credit.id);
    const paidAt = dateMs(credit.paidAt);
    return Number.isFinite(paidAt) && paidAt <= now.getTime() && now.getTime() - paidAt <= ttl;
  });
}

function newNotice(code: string, message: string, sku?: string, relatedSku?: string, amountCents?: number): CartNotice {
  return { code, message, ...(sku ? { sku } : {}), ...(relatedSku ? { relatedSku } : {}), ...(amountCents !== undefined ? { amountCents } : {}) };
}

function resolveLines(input: readonly CartLineInput[], notices: CartNotice[], errors: CartNotice[]): Map<string, number> {
  const quantities = new Map<string, number>();
  for (const raw of input) {
    const originalSku = raw.sku;
    const canonicalSku = resolveCatalogSku(originalSku);
    const product = productsBySku.get(canonicalSku ?? originalSku);
    if (!product || !canonicalSku) {
      errors.push(newNotice("unavailable_product", `El producto ${originalSku} no está disponible para el carrito.`, originalSku));
      continue;
    }
    const qty = raw.qty ?? 1;
    if (!Number.isInteger(qty) || qty < 1 || (originalSku === "amazon-listing" && qty > 50) || (originalSku !== "amazon-listing" && qty !== 1)) {
      errors.push(newNotice("invalid_quantity", `La cantidad indicada para ${originalSku} no es válida.`, originalSku));
      continue;
    }
    if (canonicalSku !== originalSku) notices.push(newNotice("alias_resolved", "La opción se unificó con la auditoría de Amazon del catálogo.", originalSku, canonicalSku));
    const previousQty = quantities.get(canonicalSku) ?? 0;
    if (canonicalSku === "amazon-listing" && previousQty + qty > 50) {
      errors.push(newNotice("invalid_quantity", "La cantidad total de productos en el listado no puede superar 50.", originalSku));
      continue;
    }
    if (canonicalSku !== "amazon-listing" && previousQty > 0) {
      notices.push(newNotice("duplicate_item_merged", `${canonicalSku} ya estaba en el carrito; se conserva una sola unidad.`, canonicalSku));
      quantities.set(canonicalSku, 1);
    } else {
      quantities.set(canonicalSku, previousQty + qty);
    }
  }
  return quantities;
}

function enforceExclusivePlans(lines: Map<string, number>, notices: CartNotice[]): void {
  const lastSkuByGroup = new Map<string, string>();
  for (const sku of lines.keys()) {
    const group = productsBySku.get(sku)?.checkout?.exclusiveGroup;
    if (group) lastSkuByGroup.set(group, sku);
  }
  for (const sku of [...lines.keys()]) {
    const group = productsBySku.get(sku)?.checkout?.exclusiveGroup;
    if (group && lastSkuByGroup.get(group) !== sku) {
      const selected = lastSkuByGroup.get(group)!;
      lines.delete(sku);
      notices.push(newNotice("exclusive_plan_replaced", `Se reemplazó ${sku} por ${selected}; solo se puede elegir un plan de esa división.`, sku, selected));
    }
  }
}

function removeIncludedProducts(lines: Map<string, number>, notices: CartNotice[]): void {
  for (const rule of includedRules) {
    if (!lines.has(rule.parentSku)) continue;
    for (const childSku of rule.includedSkus) {
      if (lines.delete(childSku)) {
        notices.push(newNotice("included_item_removed", `${childSku} se quitó porque ya está incluido en ${rule.parentSku}.`, childSku, rule.parentSku));
      }
    }
  }
}

function applyGoogleBundle(lines: Map<string, number>, notices: CartNotice[]): number {
  const presentParts = GOOGLE_KIT_PART_SKUS.filter((sku) => lines.has(sku));
  if (presentParts.length < GOOGLE_KIT_PART_SKUS.length) {
    if (presentParts.length === GOOGLE_KIT_PART_SKUS.length - 1) {
      const missing = GOOGLE_KIT_PART_SKUS.find((sku) => !lines.has(sku))!;
      notices.push(newNotice("google_kit_suggestion", `Agrega ${missing} para sustituir las cuatro piezas por el Kit de arranque Google Ads.`, GOOGLE_KIT_SKU, missing));
    }
    return 0;
  }

  let partsPrice = 0;
  for (const sku of GOOGLE_KIT_PART_SKUS) {
    const price = productsBySku.get(sku)?.price;
    if (price) partsPrice += lowerBoundCents(price) ?? 0;
    lines.delete(sku);
  }
  const kit = productsBySku.get(GOOGLE_KIT_SKU);
  const kitPrice = kit ? lowerBoundCents(kit.price) ?? 0 : 0;
  lines.set(GOOGLE_KIT_SKU, 1);
  const savings = Math.max(0, partsPrice - kitPrice);
  notices.push(newNotice("google_kit_applied", "Las cuatro piezas se sustituyeron por el Kit de arranque Google Ads.", GOOGLE_KIT_SKU, undefined, savings));
  return savings;
}

function resolveCart(input: readonly CartLineInput[]): { lines: Map<string, number>; notices: CartNotice[]; errors: CartNotice[]; savingsCents: number } {
  const notices: CartNotice[] = [];
  const errors: CartNotice[] = [];
  const lines = resolveLines(input, notices, errors);
  enforceExclusivePlans(lines, notices);
  removeIncludedProducts(lines, notices);
  if (lines.has("web-maintenance") && ![...lines.keys()].some((sku) => projectSkuSet.has(sku))) {
    lines.delete("web-maintenance");
    errors.push(newNotice("maintenance_requires_project", "El mantenimiento solo se agrega junto con un proyecto web elegible.", "web-maintenance"));
  }

  const hasWebProject = [...lines.keys()].some((sku) => sku.startsWith("web-") && sku !== "web-maintenance");
  const siteOverlap = SOFT_OVERLAPS.find((rule) => rule.parentSku === "web-project" && rule.includedSkus.some((sku) => lines.has(sku)));
  if (hasWebProject && siteOverlap) notices.push(newNotice("web_system_overlap", "Revisa el alcance: el proyecto web y el sistema integrado pueden cubrir trabajo de sitio compartido.", siteOverlap.includedSkus.find((sku) => lines.has(sku))));

  const savingsCents = applyGoogleBundle(lines, notices);
  return { lines, notices, errors, savingsCents };
}

export function splitFixedFromQuote(cart: readonly CartLineInput[]): { fixed: CartLineInput[]; quote: CartLineInput[] } {
  const fixed: CartLineInput[] = [];
  const quote: CartLineInput[] = [];
  for (const item of cart) {
    const sku = resolveCatalogSku(item.sku);
    if (!sku) continue;
    const product = productsBySku.get(sku);
    if (!product) continue;
    const target = product.checkout?.mode === "pay_now" ? fixed : quote;
    target.push({ sku, qty: item.qty ?? 1 });
  }
  return { fixed, quote };
}

function lineBindingAmount(product: Plan, qty: number): number | null {
  if (product.price.kind !== "fixed" || product.price.amount <= 0) return null;
  return toCents(product.price.amount) * qty;
}

function buildCharges(lines: PricedCartLine[], mode: CheckoutMode): ScheduledCharge[] {
  const charges: ScheduledCharge[] = [];
  for (const line of lines) {
    if (line.product.checkout?.billing === "monthly") {
      const minMonths = line.product.checkout.minMonths ?? 1;
      for (let installment = 1; installment <= minMonths; installment += 1) {
        charges.push({
          sku: line.sku,
          installment,
          offsetMonths: installment - 1,
          amountCents: mode === "quote" ? null : installment === 1 ? Math.max(0, (line.lineCents ?? 0) - line.creditCents) : line.unitCents,
          due: installment === 1 ? "today" : "scheduled",
        });
      }
    } else if (line.product.checkout?.billing === "project_split") {
      charges.push({ sku: line.sku, installment: 1, offsetMonths: 0, amountCents: null, due: "today" });
      charges.push({ sku: line.sku, installment: 2, offsetMonths: 0, amountCents: null, due: "at_delivery" });
    } else {
      charges.push({ sku: line.sku, installment: 1, offsetMonths: 0, amountCents: mode === "quote" ? null : line.lineCents, due: "today" });
    }
  }
  return charges;
}

export function priceCart(
  input: readonly CartLineInput[],
  options: { credits?: readonly AuditCredit[]; now?: Date; groupId?: string; taxConfig?: CheckoutTaxConfig } = {},
): CartPricingResult {
  const { lines: cart, notices, errors, savingsCents } = resolveCart(input);
  if (errors.length > 0 || cart.size === 0) return { orders: [], notices, errors, savingsCents };

  const entries = [...cart.entries()];
  const globalMode: CheckoutMode = entries.some(([sku]) => productsBySku.get(sku)?.checkout?.mode === "quote") ? "quote" : "pay_now";
  const currencyGroups = new Map<Currency, Array<[string, number]>>();
  for (const entry of entries) {
    const product = productsBySku.get(entry[0])!;
    const currency = priceCurrency(product.price) ?? product.checkout?.currency ?? "MXN";
    const group = currencyGroups.get(currency) ?? [];
    group.push(entry);
    currencyGroups.set(currency, group);
  }
  const mixedCurrencies = currencyGroups.size > 1;
  const groupId = mixedCurrencies ? options.groupId ?? "cart-group" : undefined;
  const now = options.now ?? new Date();
  const credits = validCredits(options.credits ?? [], now);
  const reservedCreditIds = new Set<string>();
  const orders: CheckoutOrder[] = [];

  for (const [currency, group] of currencyGroups) {
    const pricedLines: PricedCartLine[] = group.map(([sku, qty]) => {
      const product = productsBySku.get(sku)!;
      const unitCents = lineBindingAmount(product, 1);
      const lineCents = unitCents === null ? null : unitCents * qty;
      const lowerBound = lowerBoundCents(product.price);
      return {
        sku,
        qty,
        product,
        currency,
        binding: globalMode === "pay_now" && lineCents !== null,
        unitCents,
        lineCents,
        indicativeCents: lowerBound === null ? null : lowerBound * qty,
        creditCents: 0,
        creditPending: false,
      };
    });

    const appliedCredits: AppliedCredit[] = [];
    const pendingCreditIds: string[] = [];
    let creditCents = 0;
    const fixedEligibleLines = pricedLines.filter((line) => line.product.checkout?.mode === "pay_now" && line.product.checkout?.billing === "monthly");
    for (const credit of credits) {
      if (reservedCreditIds.has(credit.id) || credit.currency !== currency) continue;
      const eligible = AUDIT_CREDIT_ELIGIBILITY[credit.auditSku] ?? [];
      const target = pricedLines.find((line) => eligible.includes(line.sku));
      if (!target) continue;
      if (globalMode === "pay_now" && fixedEligibleLines.includes(target)) {
        const targetRoom = Math.max(0, (target.lineCents ?? 0) - target.creditCents);
        const applied = Math.min(credit.amountCents, targetRoom);
        if (applied > 0) {
          reservedCreditIds.add(credit.id);
          creditCents += applied;
          appliedCredits.push({ creditId: credit.id, auditSku: credit.auditSku, amountCents: applied });
          target.creditCents += applied;
        }
      } else {
        if (pendingCreditIds.includes(credit.id)) continue;
        reservedCreditIds.add(credit.id);
        target.creditPending = true;
        pendingCreditIds.push(credit.id);
      }
    }

    const allBinding = globalMode === "pay_now" && pricedLines.every((line) => line.lineCents !== null);
    const subtotal = allBinding ? pricedLines.reduce((sum, line) => sum + (line.lineCents ?? 0), 0) : null;
    const taxableSubtotal = subtotal === null
      ? null
      : pricedLines.reduce((sum, line) => sum + (line.product.checkout?.taxable ? line.lineCents ?? 0 : 0), 0);
    const taxableBase = taxableSubtotal === null ? null : Math.max(0, taxableSubtotal - creditCents);
    const taxCents = taxableBase === null ? null : applyRateCents(taxableBase, taxRateForCurrency(currency, options.taxConfig));
    const totalCents = subtotal === null || taxCents === null ? null : Math.max(0, subtotal - creditCents) + taxCents;
    const indicativeAmount = pricedLines.reduce((sum, line) => sum + (line.indicativeCents ?? 0), 0);
    const hasIndicative = pricedLines.some((line) => line.indicativeCents !== null);
    const hasProjectSplit = pricedLines.some((line) => line.product.checkout?.billing === "project_split");

    orders.push({
      currency,
      mode: globalMode,
      ...(groupId ? { groupId } : {}),
      lines: pricedLines,
      subtotalCents: subtotal,
      creditCents,
      taxBaseCents: taxableBase,
      taxCents,
      totalCents,
      indicativeFrom: globalMode === "quote" && hasIndicative ? { amountCents: indicativeAmount, binding: false } : null,
      appliedCredits,
      creditLines: appliedCredits.map((credit) => ({
        sku: `credit-${credit.creditId}`,
        auditSku: credit.auditSku,
        amountCents: -credit.amountCents,
        installment: 1,
      })),
      pendingCreditIds,
      charges: buildCharges(pricedLines, globalMode),
      projectSplit: hasProjectSplit ? { depositPercent: CHECKOUT_DEFAULTS.projectDepositPercent as 50, balancePercent: 50, finalAmountCents: null } : null,
    });
  }

  return { orders, notices, errors, savingsCents };
}
