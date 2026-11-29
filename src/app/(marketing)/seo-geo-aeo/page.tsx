import type { Metadata } from "next";
import { getDivision } from "@/config/catalog";
import { ServiceLanding } from "@/components/site/ServiceLanding";

export const metadata: Metadata = {
  title: "SEO, GEO y AEO",
  description: "Auditoría, SEO y posicionamiento en buscadores y motores de respuesta con precios publicados.",
  alternates: { canonical: "/seo-geo-aeo" },
};

export default function SearchVisibilityPage() {
  return <ServiceLanding division={getDivision("seo-geo-aeo")} />;
}
