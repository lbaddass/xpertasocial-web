export const CONSENT_COOKIE = "xs_measurement_consent";
export const CONSENT_EVENT = "xs-measurement-consent";
export type MeasurementConsent = { analytics: boolean; marketing: boolean };

export function parseConsent(value?: string): MeasurementConsent {
  return { analytics: value === "a" || value === "am", marketing: value === "m" || value === "am" };
}

export function readConsent(): MeasurementConsent {
  if (typeof document === "undefined") return parseConsent();
  const value = document.cookie.split("; ").find((part) => part.startsWith(CONSENT_COOKIE + "="))?.split("=")[1];
  return parseConsent(value);
}

export function saveConsent(consent: MeasurementConsent) {
  const previous = readConsent();
  const value = (consent.analytics ? "a" : "") + (consent.marketing ? "m" : "") || "none";
  document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=15552000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  if ((previous.analytics && !consent.analytics) || (previous.marketing && !consent.marketing)) {
    try { localStorage.removeItem("xs_attribution"); } catch { /* Storage can be unavailable. */ }
    // Third-party scripts cannot be unloaded reliably from an existing document.
    location.reload();
    return;
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
