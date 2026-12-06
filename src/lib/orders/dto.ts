import type { BankDetails, Order, PublicOrderDto } from "./types";
import { getBankDetails, type BankEnv } from "./bank-details";

const bankVisibleStatuses = new Set(["esperando_pago", "comprobante_recibido"]);

export function toPublicOrderDto(order: Order, env: BankEnv): PublicOrderDto {
  const { details, valid } = getBankDetails(env);
  const bankDetails: BankDetails = {};
  if (valid && details && bankVisibleStatuses.has(order.status)) {
    const currencies = new Set(order.pricing.orders.map((item) => item.currency));
    if (currencies.has("MXN") && details.MXN) bankDetails.MXN = details.MXN;
    if (currencies.has("USD") && details.USD) bankDetails.USD = details.USD;
  }
  return {
    code: order.code,
    reference: order.reference,
    status: order.status,
    customer: { name: order.customer.name, company: order.customer.company },
    pricing: order.pricing,
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    proofs: order.proofs.map(({ id, mediaType, size, createdAt }) => ({ id, mediaType, size, createdAt })),
    ...(Object.keys(bankDetails).length ? { bankDetails } : {}),
  };
}
