/**
 * Eventos del Meta Pixel en el navegador. Los parámetros se limitan a contexto
 * de página/acción; nunca se envían campos de contacto desde el pixel.
 */
declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

type EventParams = Record<string, string | number | undefined>;

const PIXEL_ID = "1882591799730491";

export function getMetaPixelId() {
  return PIXEL_ID;
}

export function trackMetaEvent(event: string, params: EventParams = {}) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;

  if (event === "PageView") {
    window.fbq("track", "PageView");
    return;
  }

  if (event === "generate_lead") {
    const eventId = params.event_id ?? params.lead_id;
    // El honeypot del formulario server action devuelve "ok" para bots.
    if (eventId === "ok") return;

    const customData: Record<string, string> = {};
    const contentName = params.servicio ?? params.solution;
    if (typeof contentName === "string") customData.content_name = contentName;
    if (typeof params.plan === "string" && params.plan) customData.content_category = params.plan;

    window.fbq(
      "track",
      "Lead",
      customData,
      typeof eventId === "string" && eventId ? { eventID: eventId } : undefined,
    );
    return;
  }

  if (event === "click_whatsapp" || event === "click_phone" || event === "contact_click") {
    const channel = event === "click_whatsapp" ? "whatsapp" : event === "click_phone" ? "phone" : params.channel;
    const placement = params.placement ?? params.location;
    const customData: Record<string, string> = {};
    if (typeof channel === "string") customData.channel = channel;
    if (typeof placement === "string") customData.placement = placement;
    window.fbq("track", "Contact", customData);
    return;
  }

  const customEvents: Record<string, string> = {
    form_start: "LeadFormStart",
    lead_form_start: "LeadFormStart",
    lead_form_step: "LeadFormStep",
    form_error: "LeadFormError",
    contact_menu_open: "ContactMenuOpen",
    view_service: "ViewService",
    select_product: "SelectProduct",
  };
  const metaEvent = customEvents[event];
  if (!metaEvent) return;

  const customData: Record<string, string | number> = {};
  for (const key of ["form", "servicio", "plan", "step", "placement", "location"]) {
    const value = params[key];
    if ((typeof value === "string" && value.length <= 100) || typeof value === "number") {
      customData[key] = value;
    }
  }
  window.fbq("trackCustom", metaEvent, customData);
}
