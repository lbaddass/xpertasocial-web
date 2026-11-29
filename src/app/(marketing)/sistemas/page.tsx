import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { conditions, integratedSystems } from "@/config/catalog";
import { quoteHref } from "@/content/divisionUi";
import { Container, Section, SectionHeading, PlanCard } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Sistemas integrados de adquisición",
  description: "Paquetes de implementación para conectar sitio, campañas, SEO y medición con un solo responsable.",
  alternates: { canonical: "/sistemas" },
};

export default function SystemsPage() {
  return <>
    <Section labelledBy="systems-title">
      <Container>
        <SectionHeading id="systems-title" eyebrow="Sistemas integrados" title="Todo conectado, un solo responsable." intro="Paquetes de implementación que reúnen las piezas que tu operación necesita. La gestión mensual se contrata aparte según el canal." />
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {integratedSystems.map((plan) => <PlanCard key={plan.id} plan={plan} cta={{ href: quoteHref("Sistema integrado (varias piezas)", plan.name), label: `Cotizar ${plan.name}` }} />)}
        </div>
        <p className="mt-6 text-sm text-white/55">{conditions.tax} {conditions.projectPayments} {conditions.exclusions}</p>
      </Container>
    </Section>
    <Section tone="raised">
      <Link href="/como-trabajamos" className="neon-card-hover flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-panel p-6">
        <span><span className="block font-mono text-xs uppercase tracking-wider text-white/50">Siguiente paso</span><span className="mt-1 block text-lg font-semibold text-white">Conoce cómo trabajamos</span></span><ArrowRight aria-hidden="true" className="text-neonBlue" />
      </Link>
    </Section>
  </>;
}
