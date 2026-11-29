import type { Metadata } from "next";
import { getDivision } from "@/config/catalog";
import { ServiceLanding } from "@/components/site/ServiceLanding";

export const metadata: Metadata = {
  title: "Gestión de Amazon Ads",
  description: "Planes publicados para gestionar Sponsored Ads, video y DSP en Amazon México y Estados Unidos.",
  alternates: { canonical: "/amazon-ads" },
};

export default function AmazonAdsPage() {
  return <ServiceLanding division={getDivision("amazon-ads")} />;
}
