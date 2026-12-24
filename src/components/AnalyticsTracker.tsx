"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { trackMarketingEvent, trackPageView } from "@/lib/marketing-tracking";
import { captureAttribution } from "@/lib/contact/attribution";
import { CONSENT_EVENT, readConsent } from "@/lib/marketing-consent";

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const query = searchParams.toString();
  useEffect(() => {
    const consent = readConsent();
    if (consent.analytics || consent.marketing) captureAttribution();
    trackPageView();
  }, [pathname, query]);

  useEffect(() => {
    const onConsent = () => {
      const consent = readConsent();
      if (consent.analytics || consent.marketing) captureAttribution();
      trackPageView();
    };
    window.addEventListener(CONSENT_EVENT, onConsent);
    return () => window.removeEventListener(CONSENT_EVENT, onConsent);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.closest("[data-marketing-tracked]")) return;
      const url = new URL(link.href);
      if (url.origin === window.location.origin && url.pathname === "/diagnostico") {
        trackMarketingEvent("diagnostic_cta_click", { placement: "page" });
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
