"use client";
import { trackMarketingEvent } from "./marketing-tracking";

/** Eventos de medición del sitio comercial. */
export type SiteEvent =
  | "generate_lead"
  | "click_whatsapp"
  | "click_phone"
  | "form_start"
  | "form_error"
  | "view_service"
  | "select_product";

export function track(event: SiteEvent, params: Record<string, string | number | undefined> = {}): void {
  trackMarketingEvent(event, params);
}
