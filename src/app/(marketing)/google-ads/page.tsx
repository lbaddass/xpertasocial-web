import type { Metadata } from "next";
import { getDivision } from "@/config/catalog";
import { ServiceLanding } from "@/components/site/ServiceLanding";

export const metadata: Metadata = {
  title: "Gestión de Google Ads",
  description: "Campañas de Google Ads con precios publicados, medición de conversiones y optimización.",
  alternates: { canonical: "/google-ads" },
};

export default function GoogleAdsPage() {
  return <ServiceLanding division={getDivision("google-ads")} />;
}
