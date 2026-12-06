import { z } from "zod";

export const orderInputSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    whatsapp: z.string().trim().regex(/^\+?[\d\s().-]{8,24}$/).transform((value) => value.replace(/[\s().-]/g, "")).refine((value) => /^\+?\d{8,15}$/.test(value)),
    company: z.string().trim().min(1).max(120),
  }).strict(),
  cart: z.array(z.object({ sku: z.string().trim().min(1).max(80), qty: z.number().int().min(1).max(50).optional() }).strict()).min(1).max(25),
  turnstileToken: z.string().min(1).max(2048),
}).strict();

export const acceptInputSchema = z.object({ turnstileToken: z.string().min(1).max(2048) }).strict();

export function normalizedJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(normalizedJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${normalizedJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
