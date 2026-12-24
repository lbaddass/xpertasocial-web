"use client";
import { readConsent } from "./marketing-consent";

type Tag = (...args: unknown[]) => void;
type Pixel = Tag & {
  callMethod?: Tag;
  queue: IArguments[];
  loaded: boolean;
  version: string;
  push: Pixel;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Tag;
    fbq?: Pixel;
    _fbq?: Pixel;
    __xsGoogleReady?: boolean;
    __xsPixelReady?: boolean;
    __xsGaConfigured?: boolean;
    __xsAdsConfigured?: boolean;
    __xsGoogleConsent?: string;
    __xsLastGaPage?: string;
    __xsLastPixelPage?: string;
  }
}

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-Y4VM4XNER6";
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1882591799730491";
const ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
const ADS_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_LEAD_LABEL;
const CAMPAIGN_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

function enabled() {
  if (typeof window === "undefined" || process.env.NEXT_PUBLIC_TRACKING_ENABLED === "false") return false;
  if (/^\/(pedido|checkout|admin|login)(\/|$)/.test(window.location.pathname)) return false;
  return process.env.NEXT_PUBLIC_TRACKING_ENABLED === "true" ||
    ["xpertasocial.com", "www.xpertasocial.com"].includes(window.location.hostname);
}

function script(id: string, src: string) {
  if (document.getElementById(id)) return;
  const element = document.createElement("script");
  element.id = id;
  element.async = true;
  element.src = src;
  document.head.appendChild(element);
}

export function initMarketing() {
  if (!enabled()) return false;
  const consent = readConsent();
  if (!consent.analytics && !consent.marketing) return false;
  const googleId = consent.analytics && /^G-[A-Z0-9]+$/.test(GA_ID) ? GA_ID :
    consent.marketing && ADS_ID && /^AW-\d+$/.test(ADS_ID) ? ADS_ID : undefined;

  if (googleId && !window.__xsGoogleReady) {
    window.__xsGoogleReady = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
      // gtag expects an Arguments object.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag("consent", "default", {
      analytics_storage: consent.analytics ? "granted" : "denied",
      ad_storage: consent.marketing ? "granted" : "denied",
      ad_user_data: consent.marketing ? "granted" : "denied",
      ad_personalization: consent.marketing ? "granted" : "denied",
    });
    window.gtag("js", new Date());
    script("xs-gtag", `https://www.googletagmanager.com/gtag/js?id=${googleId}`);
  }
  const googleConsent = `${consent.analytics}:${consent.marketing}`;
  if (window.gtag && window.__xsGoogleReady && window.__xsGoogleConsent !== googleConsent) {
    window.__xsGoogleConsent = googleConsent;
    window.gtag("consent", "update", {
      analytics_storage: consent.analytics ? "granted" : "denied",
      ad_storage: consent.marketing ? "granted" : "denied",
      ad_user_data: consent.marketing ? "granted" : "denied",
      ad_personalization: consent.marketing ? "granted" : "denied",
    });
  }
  if (window.gtag && consent.analytics && !window.__xsGaConfigured && /^G-[A-Z0-9]+$/.test(GA_ID)) {
    window.__xsGaConfigured = true;
    window.gtag("config", GA_ID, { send_page_view: false, page_location: safeLocation(), page_referrer: safeReferrer() });
  }
  if (window.gtag && consent.marketing && !window.__xsAdsConfigured && ADS_ID && /^AW-\d+$/.test(ADS_ID)) {
    window.__xsAdsConfigured = true;
    window.gtag("config", ADS_ID, { send_page_view: false });
  }

  if (consent.marketing && !window.__xsPixelReady && /^\d+$/.test(PIXEL_ID)) {
    window.__xsPixelReady = true;
    if (!window.fbq) {
      const pixel = function (...args: unknown[]) {
        if (pixel.callMethod) pixel.callMethod(...args);
        // Meta's loader consumes Arguments objects from its bootstrap queue.
        // eslint-disable-next-line prefer-rest-params
        else pixel.queue.push(arguments);
      } as Pixel;
      pixel.queue = [];
      pixel.loaded = true;
      pixel.version = "2.0";
      pixel.push = pixel;
      window.fbq = pixel;
      window._fbq = window._fbq || pixel;
    }
    window.fbq("init", PIXEL_ID);
    script("xs-meta-pixel", "https://connect.facebook.net/en_US/fbevents.js");
  }
  return true;
}

/** Excludes fragments and arbitrary query parameters, which may contain private data. */
function safeLocation() {
  const url = new URL(window.location.href);
  const safe = new URL(url.pathname, url.origin);
  const keys = readConsent().marketing ? [...CAMPAIGN_PARAMS, "gclid", "gbraid", "wbraid", "fbclid"] : CAMPAIGN_PARAMS;
  for (const key of keys) {
    const value = url.searchParams.get(key);
    if (value) safe.searchParams.set(key, value.slice(0, 200));
  }
  return safe.href;
}

function safeReferrer() {
  try {
    const url = new URL(document.referrer);
    return url.origin + url.pathname;
  } catch {
    return "";
  }
}

export function trackPageView() {
  if (!initMarketing()) return;
  const location = safeLocation();
  const referrer = window.__xsLastGaPage || window.__xsLastPixelPage || safeReferrer();
  const consent = readConsent();
  if (consent.analytics && window.__xsGaConfigured && window.__xsLastGaPage !== location) {
    window.__xsLastGaPage = location;
    window.gtag?.("event", "page_view", { send_to: GA_ID, page_location: location, page_referrer: referrer, page_title: document.title });
  }
  if (consent.marketing && window.__xsPixelReady && window.__xsLastPixelPage !== location) {
    window.__xsLastPixelPage = location;
    window.fbq?.("track", "PageView");
  }
}

const PARAMS = ["channel", "location", "placement", "servicio", "solution", "step", "form", "canal"] as const;
const EVENTS = new Set([
  "generate_lead", "contact_click", "click_whatsapp", "click_phone", "form_start",
  "form_error", "view_service", "select_product", "lead_form_start", "lead_form_step",
  "contact_menu_open", "diagnostic_cta_click",
]);

export function trackMarketingEvent(event: string, input: Record<string, unknown> = {}) {
  if (!EVENTS.has(event) || !initMarketing()) return;
  const params: Record<string, string | number> = {};
  for (const key of PARAMS) {
    const value = input[key];
    if (typeof value === "string") params[key] = value.slice(0, 100);
    else if (typeof value === "number" && Number.isFinite(value)) params[key] = value;
  }
  const consent = readConsent();
  if (consent.analytics && window.__xsGaConfigured)
    window.gtag?.("event", event, { ...params, send_to: GA_ID, page_location: safeLocation() });

  if (event === "generate_lead") {
    const id = typeof input.event_id === "string" ? input.event_id : input.lead_id;
    const options = typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id) ? { eventID: id } : undefined;
    if (consent.marketing && window.__xsPixelReady)
      window.fbq?.("track", "Lead", { content_name: params.servicio || params.solution || "contacto" }, options);
    if (consent.marketing && window.__xsAdsConfigured && ADS_ID && /^AW-\d+$/.test(ADS_ID) && ADS_LABEL && /^[\w-]+$/.test(ADS_LABEL)) {
      window.gtag?.("event", "conversion", { send_to: `${ADS_ID}/${ADS_LABEL}` });
    }
  } else if (event === "click_whatsapp" || event === "click_phone" ||
    (event === "contact_click" && ["whatsapp", "llamar", "phone", "agenda"].includes(String(params.channel)))) {
    if (consent.marketing && window.__xsPixelReady) window.fbq?.("track", "Contact", params);
  }
}
