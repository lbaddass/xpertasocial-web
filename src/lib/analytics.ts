"use client";

import { trackMetaEvent } from "@/lib/meta-pixel";

/**
 * Eventos de medición del sitio comercial.
 * La configuración completa (Consent Mode v2, IDs por entorno, conversiones de Google Ads) se hace en
 * la Sesión 4. Aquí solo se emiten los eventos con nombres estables.
 */
export type SiteEvent =
  | "generate_lead"
  | "click_whatsapp"
  | "click_phone"
  | "form_start"
  | "form_error"
  | "view_service"
  | "select_product";

export function track(event: SiteEvent, params: Record<string, string | number | undefined> = {}): void {
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") {
    // Keep the internal lead ID for Meta event deduplication, but do not send
    // a linkable lead identifier to Google Analytics.
    const analyticsParams = Object.fromEntries(
      Object.entries(params).filter(([key]) => key !== "lead_id"),
    );
    window.gtag("event", event, analyticsParams);
  }
  trackMetaEvent(event, params);
}
