import Link from "next/link";
import { ArrowRight, Check, Clock, ShieldCheck } from "lucide-react";
import type { Division } from "@/config/catalog";
import { conditions, formatPrice } from "@/config/catalog";
import { divisionUi, quoteHref } from "@/content/divisionUi";
import { WhatsAppLink } from "./ContactLinks";
import { Container, Eyebrow, FeatureList, Glow, Section, SectionHeading } from "./ui";
import { PlanExperience } from "./PlanExperience";

const nextStep: Record<Division["id"], { href: string; title: string; description: string }> = {
  "amazon-ads": { href: "/diseno-paginas-web", title: "Landing externa + Google Ads", description: "Lleva tráfico propio a tus productos." },
  "google-ads": { href: "/seo-geo-aeo", title: "SEO, GEO y AEO", description: "Construye visibilidad que se acumula." },
  web: { href: "/google-ads", title: "Google Ads", description: "Lleva prospectos a tu nueva página." },
  "seo-geo-aeo": { href: "/diseno-paginas-web", title: "Un sitio listo para crecer", description: "Mejora la base técnica y la conversión." },
};

export function ServiceLanding({ division }: { division: Division }) {
  const ui = divisionUi[division.id];
  const next = nextStep[division.id];
  const includes = division.plans.find((plan) => plan.recommended)?.features ?? division.plans[0]?.features ?? [];
  return (
    <>
      <section className="relative overflow-hidden" aria-labelledby="service-title">
        <Glow />
        <Container className="relative grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <Eyebrow tone={ui.accent}>{division.eyebrow}</Eyebrow>
            <h1 id="service-title" className="mt-5 max-w-4xl font-heading text-[clamp(2.25rem,6vw,4.25rem)] font-semibold leading-[1.06] tracking-tight text-white">{division.headline}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 sm:text-xl">{division.summary}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={quoteHref(ui.solution)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-neonBlue px-6 font-semibold text-black transition hover:brightness-110">Cotizar {division.name}<ArrowRight aria-hidden="true" size={17} /></Link>
              <WhatsAppLink placement="division_header" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-neonLime/40 px-6 font-medium text-neonLime transition hover:bg-neonLime/10">WhatsApp</WhatsAppLink>
            </div>
            <ul className="mt-6 flex flex-wrap gap-2 text-xs text-white/70">
              <li className="inline-flex min-h-8 items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3"><Check aria-hidden="true" size={14} className="text-neonLime" />Cuentas a tu nombre</li>
              <li className="inline-flex min-h-8 items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3"><Clock aria-hidden="true" size={14} className="text-neonBlue" />Respuesta en 1 día hábil</li>
              <li className="inline-flex min-h-8 items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3"><ShieldCheck aria-hidden="true" size={14} className="text-neonPink" />Alcance por escrito</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-panel/90 p-6 sm:p-8">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-white/55">Qué incluye</p>
            <FeatureList items={includes} tone={ui.accent} />
            <p className="mt-6 border-t border-white/10 pt-5 text-sm leading-relaxed text-white/60">{division.currency === "USD" ? "Precios en USD." : "Precios en MXN + IVA."} La inversión publicitaria se paga directamente a la plataforma.</p>
          </div>
        </Container>
      </section>

      <Section id="planes" tone="raised">
        <PlanExperience division={division} />
      </Section>

      {division.extras?.length ? <Section id="complementos">
        <SectionHeading id="complementos-titulo" eyebrow="Complementos" title="Suma solo lo que hace falta." intro="Opciones que pueden integrarse según tu cuenta, productos y objetivos." tone={ui.accent} />
        <div className="mt-8 divide-y divide-white/10 rounded-2xl border border-white/10 bg-panel px-5">
          {division.extras.map((extra) => <div key={extra.id} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><div><h3 className="font-medium text-white">{extra.name}</h3>{extra.idealFor ? <p className="mt-1 max-w-2xl text-sm text-white/60">{extra.idealFor}</p> : null}</div><span className="shrink-0 font-semibold text-white">{formatPrice(extra.price)}{extra.price.kind !== "quote" && extra.price.kind !== "pending" ? <small className="ml-2 text-xs font-normal text-white/55">{division.currency === "USD" ? "USD" : "MXN + IVA"}</small> : null}</span></div>)}
        </div>
      </Section> : null}

      <Section id="condiciones" tone="raised">
        <details className="rounded-2xl border border-white/10 bg-panel p-5 sm:p-6">
          <summary className="cursor-pointer list-none font-semibold text-white marker:hidden">Condiciones del servicio <span className="float-right text-neonBlue">+</span></summary>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-white/65">{division.footnote} {conditions.validity} {conditions.projectPayments} {conditions.exclusions}</p>
        </details>
      </Section>

      <Section>
        <Link href={next.href} className="neon-card-hover flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-panel p-6 sm:flex-row sm:items-center sm:p-8">
          <div><p className="font-mono text-xs uppercase tracking-[0.16em] text-white/50">Siguiente paso natural</p><h2 className="mt-2 text-xl font-semibold text-white">{next.title}</h2><p className="mt-1 text-sm text-white/60">{next.description}</p></div><ArrowRight aria-hidden="true" size={20} className="shrink-0 text-neonBlue" />
        </Link>
      </Section>
    </>
  );
}
