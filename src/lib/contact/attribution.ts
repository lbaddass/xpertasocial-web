import type { Attribution } from "./schema";
import { readConsent } from "../marketing-consent";

const KEY = "xs_attribution";
const TTL = 30 * 24 * 60 * 60 * 1000; // 30 días
const CLICK_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "gbraid",
  "wbraid",
  "fbclid",
] as const;

const clip = (v: string) => v.slice(0, 300);

function read(): Attribution | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const { ts, data } = JSON.parse(raw) as { ts: number; data: Attribution };
    if (Date.now() - ts > TTL) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function write(data: Attribution) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    /* modo privado o storage bloqueado: seguimos sin atribución */
  }
}

/** Guarda el último toque con parámetros de campaña, o el primero si nunca hubo ninguno. */
export function captureAttribution() {
  if (typeof window === "undefined") return;
  const consent = readConsent();
  if (!consent.analytics && !consent.marketing) return;
  try {
    const url = new URL(window.location.href);
    const found: Attribution = {};
    for (const p of CLICK_PARAMS) {
      if (!consent.marketing && !p.startsWith("utm_")) continue;
      const v = url.searchParams.get(p);
      if (v) found[p] = clip(v);
    }
    if (Object.keys(found).length > 0 || !read()) {
      const landing = new URL(url.pathname, url.origin);
      for (const key of CLICK_PARAMS) if (found[key]) landing.searchParams.set(key, found[key]!);
      let ref = "";
      try {
        const source = new URL(document.referrer);
        if (source.origin !== window.location.origin) ref = source.origin + source.pathname;
      } catch { /* No external referrer. */ }
      write({ ...found, landing_page: clip(landing.pathname + landing.search), referrer: clip(ref) });
    }
  } catch {
    /* ignorar */
  }
}

export function getAttribution(): Attribution {
  if (typeof window === "undefined") return {};
  const consent = readConsent();
  if (!consent.analytics && !consent.marketing) return {};
  const data = read() ?? {};
  if (!consent.marketing) {
    delete data.gclid;
    delete data.gbraid;
    delete data.wbraid;
    delete data.fbclid;
  }
  return data;
}
