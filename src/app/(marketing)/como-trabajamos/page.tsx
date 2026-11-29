import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { method, reportIncludes, weNeedFromYou } from "@/content/home";
import { Container, FeatureList, Section, SectionHeading, Card } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Cómo trabajamos",
  description: "Conoce el método de diagnóstico, arquitectura, ejecución, optimización y escala de XpertaSocial.",
  alternates: { canonical: "/como-trabajamos" },
};

export default function HowWeWorkPage() {
  return <>
    <Section labelledBy="method-title">
      <Container>
        <SectionHeading id="method-title" eyebrow="Cómo trabajamos" title="Un método simple, repetido cada mes." intro="Cada decisión parte de datos, objetivos y una ruta clara de conversión." desktopSplit />
        <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {method.map((step, index) => <li key={step.title} className={`neon-card-hover rounded-2xl border border-white/10 bg-panel p-6 xl:relative xl:border-0 xl:bg-transparent xl:p-2 ${index < method.length - 1 ? "desktop-method-connector" : ""}`}><span className="desktop-method-number font-mono text-sm text-neonBlue xl:inline-flex xl:rounded-full xl:bg-panel xl:px-3 xl:py-1">{String(index + 1).padStart(2, "0")}</span><h2 className="mt-3 text-xl font-semibold text-white">{step.title}</h2><p className="mt-2 text-sm leading-relaxed text-white/65">{step.text}</p></li>)}
        </ol>
      </Container>
    </Section>
    <Section tone="raised">
      <Container className="grid gap-5 md:grid-cols-2 lg:px-0">
        <Card><h2 className="font-mono text-sm uppercase tracking-wider text-neonBlue">Qué incluye tu reporte</h2><FeatureList items={reportIncludes} /></Card>
        <Card tone="pink"><h2 className="font-mono text-sm uppercase tracking-wider text-neonPink">Qué necesitamos de ti</h2><FeatureList items={weNeedFromYou} tone="pink" /></Card>
      </Container>
    </Section>
    <Section>
      <Container><Link href="/diagnostico#formulario" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-neonBlue px-5 font-semibold text-black">Agendar diagnóstico<ArrowRight aria-hidden="true" size={16} /></Link></Container>
    </Section>
  </>;
}
