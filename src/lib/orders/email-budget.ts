import type { DailyEmailBudget } from "./types";

export const DEFAULT_DAILY_EMAIL_BUDGET: DailyEmailBudget = Object.freeze({ orders: 80, leads: 20 });

function readLimit(value: string | undefined, fallback: number): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

export function getDailyEmailBudget(env: {
  DAILY_ORDER_EMAIL_BUDGET?: string;
  DAILY_LEAD_EMAIL_BUDGET?: string;
} = {}): DailyEmailBudget {
  return {
    orders: readLimit(env.DAILY_ORDER_EMAIL_BUDGET, DEFAULT_DAILY_EMAIL_BUDGET.orders),
    leads: readLimit(env.DAILY_LEAD_EMAIL_BUDGET, DEFAULT_DAILY_EMAIL_BUDGET.leads),
  };
}
