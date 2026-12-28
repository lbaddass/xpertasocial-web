import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { amazonExperience, commitments } from "@/content/home";
import { Container, Eyebrow, Glow, Pill, Section, SectionHeading } from "@/components/site/ui";
import { CommitmentsPreview, DiagnosticTabs, FaqPreview, HomeHero, HorizontalStages, PackagesCarousel, ServiceAccordion, WhatsAppHeroLink } from "@/components/site/HomeWidgets";
import { WhatsAppLink } from "@/components/site/ContactLinks";

export const metadata: Metadata = {
  title: { absolute: "XpertaSocial | Publicidad, sitios web y posicionamiento conectados" },
  description: "Amazon Ads, Google Ads, sitios web, tiendas en línea y posicionamiento en buscadores e IA, conectados en un sistema de ventas medible.",
  alternates: { canonical: "/" },
};

const coreCommitments = commitments.slice(0, 3);

export default function HomePage() {
  return <>
    <nav aria-label="Secciones de inicio" className="sticky top-16 z-30 border-b border-white/10 bg-void/95 backdrop-blur-xl lg:top-[72px]">
      <ul className="mx-auto flex max-w-content gap-1 overflow-x-auto px-3 py-2 sm:gap-2 sm:px-6 lg:px-8 xl:px-12">
        {[ ["#por-que", "Por qué"], ["#diagnosticos", "Diagnóstico"], ["#servicios", "Servicios"], ["#paquetes", "Paquetes"], ["#garantias", "Garantías"] ].map(([href, label]) => <li key={href}><a href={href} className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-white/10 px-2.5 text-[11px] text-white/75 transition hover:border-neonBlue/50 hover:text-white sm:px-3 sm:text-xs">{label}</a></li>)}
      </ul>
    </nav>

    <HomeHero />

    <Section id="por-que" tone="raised" labelledBy="why-title">
      <div className="lg:grid lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5">
          <SectionHeading id="why-title" eyebrow="01 — El sistema" title="Tu problema no son los anuncios. Es el sistema incompleto." intro="Campañas que llevan a páginas que no convierten, prospectos que nadie mide y presupuesto que se gasta sin saber qué funcionó." />
          <ul className="mt-7 grid gap-2 sm:grid-cols-3 lg:grid-cols-1">{["Campañas que llevan a páginas que no convierten", "Prospectos que nadie mide", "Presupuesto sin saber qué funcionó"].map((problem) => <li key={problem} className="rounded-xl border border-white/10 bg-panel px-4 py-3 text-sm text-white/75"><span className="mr-2 text-neonAmber">×</span>{problem}</li>)}</ul>
        </div>
        <div className="mt-8 lg:col-span-7 lg:mt-0">
          <div className="flex items-center justify-between gap-3"><h3 className="font-semibold text-white">Así lo resolvemos</h3><span className="font-mono text-[10px] uppercase tracking-wider text-white/45 lg:hidden">Desliza →</span></div>
          <div className="mt-3"><HorizontalStages /></div>
          <Link href="/como-trabajamos" className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm text-white/65 underline underline-offset-4 hover:text-white">Ver el método y qué incluye cada reporte<ArrowRight aria-hidden="true" size={15} /></Link>
        </div>
      </div>
    </Section>

    <Section id="diagnosticos" labelledBy="diagnostics-title">
      <SectionHeading id="diagnostics-title" eyebrow="02 — Empieza aquí" title="Primero revisamos lo que ya tienes." intro="Recibes hallazgos y un plan priorizado, contrates o no. Las auditorías pagadas pueden descontarse de tu primer mes bajo las condiciones publicadas." desktopSplit />
      <div className="mt-7"><DiagnosticTabs /></div>
    </Section>

    <Section id="servicios" tone="raised" labelledBy="services-title">
      <SectionHeading id="services-title" eyebrow="03 — Servicios y precios" title="Cuatro divisiones. Un solo sistema de ventas." intro="Toca una división para ver su enfoque. Los planes completos y sus alcances viven en su propia página." desktopSplit />
      <div className="mt-7"><ServiceAccordion /></div>
      <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-5 sm:p-6 lg:grid lg:grid-cols-2 lg:items-center lg:gap-8">
        <div><Eyebrow tone="amber">Credencial · Amazon Ads</Eyebrow><h3 className="mt-2 text-lg font-semibold text-white">{amazonExperience.title}</h3><p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/65">{amazonExperience.text}</p></div>
        <ul className="mt-5 hidden gap-2 text-sm text-white/70 sm:grid-cols-2 lg:mt-0 lg:grid">{["Video en streaming, display y DSP", "Cuentas en Canadá y Estados Unidos", "Tecnología, bebidas y entretenimiento", "Medición aplicada a México y LATAM"].map((point, index) => <li key={point} className="flex gap-2"><span className="font-mono text-neonAmber">{String(index + 1).padStart(2, "0")}</span>{point}</li>)}</ul>
      </div>
    </Section>

    <Section id="paquetes" labelledBy="packages-title">
      <SectionHeading id="packages-title" eyebrow="04 — Paquetes" title="Todo conectado, un solo responsable." intro="Implementaciones que reúnen las piezas que tu operación necesita; la gestión mensual se cotiza según el canal." desktopSplit />
      <div className="mt-7"><PackagesCarousel /></div>
      <p className="mt-1 text-xs text-white/50">Precios en MXN + IVA. Los proyectos se pagan 50 % al iniciar y 50 % a la entrega.</p>
      <Link href="/sistemas" className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm text-white/65 underline underline-offset-4 hover:text-white">Comparar paquetes y alcances<ArrowRight aria-hidden="true" size={15} /></Link>
    </Section>

    <Section id="garantias" tone="raised" labelledBy="commitments-title">
      <SectionHeading id="commitments-title" eyebrow="05 — Compromisos" title="Sin promesas infladas. Esto sí lo garantizamos." intro="Tres compromisos para empezar con claridad." desktopSplit />
      <div className="mt-7"><CommitmentsPreview /></div>
    </Section>

    <Section id="preguntas" labelledBy="faq-title">
      <div className="lg:grid lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-4 lg:sticky lg:top-36 lg:self-start"><SectionHeading id="faq-title" eyebrow="06 — Preguntas frecuentes" title="Lo que nos preguntan antes de empezar." /><WhatsAppLink placement="faq" className="mt-6 hidden min-h-11 items-center justify-center rounded-xl border border-neonLime/40 px-4 text-sm text-neonLime transition hover:bg-neonLime/10 lg:inline-flex">¿Otra pregunta? WhatsApp</WhatsAppLink></div>
        <div className="mt-7 lg:col-span-8 lg:mt-0"><FaqPreview /></div>
      </div>
    </Section>

    <section className="relative overflow-hidden border-t border-white/10" aria-labelledby="final-title">
      <Glow />
      <Container className="relative py-14 sm:py-20">
        <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-panel/85 p-6 sm:p-9 lg:grid lg:max-w-content lg:grid-cols-12 lg:items-center lg:gap-8">
          <div className="lg:col-span-7">
          <Pill>Llamada de diagnóstico · sin costo · 30 min</Pill>
          <h2 id="final-title" className="mt-5 font-heading text-3xl font-semibold leading-tight text-white sm:text-5xl">En 30 minutos te decimos por dónde empezar.</h2>
          <p className="mt-3 text-base leading-relaxed text-white/65">Aunque decidas hacerlo por tu cuenta.</p>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row lg:col-span-5 lg:mt-0 lg:flex-col"><Link href="/diagnostico#formulario" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-neonLime px-5 font-semibold text-black"><span className="lg:hidden">Agendar mi diagnóstico</span><span className="hidden lg:inline">Cotizar mi proyecto</span><ArrowRight aria-hidden="true" size={16} /></Link><WhatsAppHeroLink /></div>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-white/45 lg:col-span-12">{coreCommitments.map((item) => item.title).join(" · ")}</p>
        </div>
      </Container>
    </section>
  </>;
}
