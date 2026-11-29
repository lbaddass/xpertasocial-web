"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { divisions, entryDiagnostics, formatPrice, integratedSystems, type Division, type Plan } from "@/config/catalog";
import { commitments, generalFaq, systemStages } from "@/content/home";
import { divisionUi, quoteHref } from "@/content/divisionUi";
import { ButtonLink, Card, FeatureList, Faq, PlanCard, PriceTag } from "./ui";
import { WhatsAppLink } from "./ContactLinks";

const heroOptions = [
  { id: "amazon-ads", title: "Amazon Ads", detail: "Vende más en Amazon", price: "Desde 450 USD/mes", solution: "Amazon Ads" as const },
  { id: "google-ads", title: "Google Ads", detail: "Prospectos en semanas", price: "Desde $3,000/mes", solution: "Google Ads" as const },
  { id: "web", title: "Web · e-commerce", detail: "Sitios que convierten", price: "Desde $2,000", solution: "Sitio web o landing page" as const },
  { id: "seo-geo-aeo", title: "SEO · GEO · AEO", detail: "Visibilidad en buscadores e IA", price: "Desde $1,500", solution: "SEO, GEO y AEO" as const },
];

export function HomeHero() {
  const [selected, setSelected] = useState(heroOptions[0]);
  return (
    <section className="relative overflow-hidden border-b border-white/5" aria-labelledby="hero-titulo">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_45%_at_82%_20%,rgba(0,229,255,.08),transparent_75%)]" />
      <div className="relative mx-auto grid max-w-content gap-10 px-5 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:py-20">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-neonBlue sm:text-xs sm:tracking-[0.22em]">&gt; Respondemos en 1 día hábil</p>
          <h1 id="hero-titulo" className="mt-5 font-heading text-[clamp(2rem,8.6vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-white sm:text-6xl lg:text-7xl">
            <span className="block">Que te encuentren,</span><span className="block">te elijan y <span className="text-neonBlue">te compren.</span></span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">Amazon Ads, Google Ads, sitios web y SEO para buscadores e IA, conectados en un sistema de ventas que puedes medir.</p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs text-white/65">
            {["Precios publicados", "Cuentas a tu nombre", "Sin plazos ocultos"].map((item) => <span key={item} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/10 px-3"><Check aria-hidden="true" size={13} className="text-neonLime" />{item}</span>)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-panel/85 p-4 sm:p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/55">¿Qué necesitas hoy? · Elige uno</p>
          <div role="radiogroup" aria-label="Selecciona un servicio" className="mt-3 grid grid-cols-2 gap-2">
            {heroOptions.map((option) => {
              const active = selected.id === option.id;
              const index = heroOptions.indexOf(option);
              return <button key={option.id} type="button" role="radio" tabIndex={active ? 0 : -1} aria-checked={active} onKeyDown={(event) => { if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) { event.preventDefault(); const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1; const next = (index + delta + heroOptions.length) % heroOptions.length; setSelected(heroOptions[next]); (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus(); } }} onClick={() => setSelected(option)} className={`relative min-h-[88px] rounded-xl border p-3 text-left transition ${active ? "border-neonLime/70 bg-neonLime/[0.08]" : "border-white/10 bg-white/[0.02] hover:border-white/25"}`}>
                <span className="block font-mono text-[9px] uppercase tracking-[0.12em] text-white/55">{option.title}</span>
                <span className="mt-1 block text-sm font-semibold leading-tight text-white">{option.detail}</span>
                <span className="mt-1 block text-xs text-white/60">{option.price}</span>
                <span className={`absolute right-3 top-3 h-3 w-3 rounded-full border ${active ? "border-neonLime bg-neonLime" : "border-white/20"}`} aria-hidden="true" />
              </button>;
            })}
          </div>
          <Link href="/sistemas" className="mt-3 inline-flex min-h-9 items-center gap-1 text-xs text-white/65 underline decoration-white/25 underline-offset-4 hover:text-white">Necesito varias piezas conectadas<ArrowRight aria-hidden="true" size={13} /></Link>
          <Link href={quoteHref(selected.solution)} className="mt-4 flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-neonLime px-4 text-center text-sm font-semibold text-black transition hover:brightness-105">Cotizar {selected.title}<ArrowRight aria-hidden="true" size={16} /></Link>
        </div>
      </div>
    </section>
  );
}

export function DiagnosticTabs() {
  const [active, setActive] = useState(0);
  const plan = entryDiagnostics[active];
  return (
    <div>
      <div role="tablist" aria-label="Diagnósticos disponibles" className="flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-panel p-1">
        {entryDiagnostics.map((item, index) => <button key={item.id} type="button" role="tab" tabIndex={active === index ? 0 : -1} id={`diagnostic-tab-${item.id}`} aria-selected={active === index} aria-controls={`diagnostic-panel-${item.id}`} onKeyDown={(event) => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); const delta = event.key === "ArrowRight" ? 1 : -1; const next = (index + delta + entryDiagnostics.length) % entryDiagnostics.length; setActive(next); document.getElementById(`diagnostic-tab-${entryDiagnostics[next].id}`)?.focus(); } }} onClick={() => setActive(index)} className={`min-h-10 shrink-0 rounded-lg px-3 text-xs font-medium transition sm:text-sm ${active === index ? "bg-neonLime font-semibold text-black" : "text-white/65 hover:bg-white/5 hover:text-white"}`}>{index === 0 ? "Llamada gratis" : item.name.replace("Auditoría de ", "")}</button>)}
      </div>
      <div id={`diagnostic-panel-${plan.id}`} role="tabpanel" aria-labelledby={`diagnostic-tab-${plan.id}`} className="mt-4">
        <Card highlight={active === 0} tone={active === 0 ? "lime" : (["cyan", "amber", "lime", "pink"] as const)[active]} className="mx-auto max-w-2xl p-5 sm:p-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-neonLime">{active === 0 ? "Diagnóstico sin costo" : "Auditoría"}</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3"><h3 className="text-xl font-semibold text-white">{plan.name}</h3><PriceTag price={plan.price} /></div>
          <p className="mt-1 text-sm text-white/55">{plan.note}</p>
          {plan.features ? <FeatureList items={plan.features} tone={active === 0 ? "lime" : (["cyan", "amber", "lime", "pink"] as const)[active]} /> : null}
          <ButtonLink href="/diagnostico#formulario" className="mt-5 w-full">{active === 0 ? "Agendar esta semana" : "Solicitar auditoría"}</ButtonLink>
        </Card>
      </div>
    </div>
  );
}

const routeForDivision: Record<Division["id"], string> = {
  "amazon-ads": "/amazon-ads", "google-ads": "/google-ads", web: "/diseno-paginas-web", "seo-geo-aeo": "/seo-geo-aeo",
};

export function ServiceAccordion() {
  const [active, setActive] = useState<Division["id"] | null>(divisions[0]?.id ?? null);
  return <div className="space-y-2">
    {divisions.map((division) => {
      const expanded = active === division.id;
      const ui = divisionUi[division.id];
      return <article key={division.id} className={`rounded-2xl border bg-panel transition-colors ${expanded ? `${ui.accent === "amber" ? "border-neonAmber/50" : ui.accent === "pink" ? "border-neonPink/50" : ui.accent === "lime" ? "border-neonLime/50" : "border-neonBlue/50"}` : "border-white/10"}`}>
        <button type="button" aria-expanded={expanded} onClick={() => setActive(expanded ? null : division.id)} className="flex min-h-[68px] w-full items-center justify-between gap-4 px-4 py-3 text-left sm:px-5">
          <span className="flex min-w-0 items-center gap-3"><span className="font-mono text-xs text-neonLime">{division.number}</span><span className="min-w-0"><span className="block font-semibold text-white">{division.name}</span><span className="block truncate text-xs text-white/55">Desde {formatPrice(division.plans[0].price)}</span></span></span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-white/70">{expanded ? <ChevronDown aria-hidden="true" size={16} /> : <Plus aria-hidden="true" size={16} />}</span>
        </button>
        {expanded ? <div className="border-t border-white/10 px-4 pb-5 pt-4 sm:px-5">
          <h3 className="text-lg font-semibold leading-tight text-white sm:text-xl">{division.headline}</h3><p className="mt-2 text-sm leading-relaxed text-white/65">{division.summary}</p>
          <ul className="mt-4 space-y-2">{(division.plans.find((item) => item.recommended)?.features ?? division.plans[0].features ?? []).slice(0, 3).map((feature) => <li key={feature} className="flex gap-2 text-sm text-white/70"><Check aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-neonLime" />{feature}</li>)}</ul>
          <div className="mt-5 grid grid-cols-2 gap-2"><Link href={routeForDivision[division.id]} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-white/15 px-3 text-sm text-white">Ver planes<ArrowRight aria-hidden="true" size={14} /></Link><Link href={quoteHref(ui.solution)} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-neonLime px-3 text-sm font-semibold text-black">Cotizar<ArrowRight aria-hidden="true" size={14} /></Link></div>
        </div> : null}
      </article>;
    })}
  </div>;
}

export function HorizontalStages() {
  return <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-3 sm:mx-0 sm:px-0">{systemStages.map((stage) => <article key={stage.n} className="neon-card-hover w-[min(82vw,19rem)] shrink-0 snap-start rounded-2xl border border-white/10 bg-panel p-5 sm:w-72"><p className="font-mono text-[10px] uppercase tracking-[0.15em] text-neonLime">{stage.n} · {stage.title}</p><p className="mt-3 text-sm leading-relaxed text-white/70">{stage.text}</p></article>)}</div>;
}

export function PackagesCarousel() {
  return <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 xl:grid-cols-3">{integratedSystems.map((plan) => <div key={plan.id} className="w-[min(84vw,22rem)] shrink-0 snap-start sm:w-auto"><PlanCard plan={plan} cta={{ href: quoteHref("Sistema integrado (varias piezas)", plan.name), label: "Ver qué incluye" }} /></div>)}</div>;
}

export function CommitmentsPreview() {
  const [all, setAll] = useState(false);
  const visible = all ? commitments : commitments.slice(0, 3);
  return <><ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{visible.map((item) => <li key={item.title}><Card className="h-full p-5"><Check aria-hidden="true" size={17} className="text-neonLime" /><h3 className="mt-3 font-semibold text-white">{item.title}</h3><p className="mt-1 text-sm leading-relaxed text-white/60">{item.text}</p></Card></li>)}</ul><button type="button" onClick={() => setAll((value) => !value)} className="mt-4 flex min-h-11 w-full items-center justify-center rounded-xl border border-white/15 text-sm text-white/75 transition hover:border-white/30 hover:text-white">{all ? "Ver menos" : "Ver todos los compromisos"}</button></>;
}

export function FaqPreview() {
  const [all, setAll] = useState(false);
  return <><Faq items={all ? generalFaq : generalFaq.slice(0, 4)} /><button type="button" onClick={() => setAll((value) => !value)} className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm text-white/65 underline underline-offset-4 hover:text-white">{all ? "Ver menos" : `Ver las ${generalFaq.length} preguntas`}<ChevronRight aria-hidden="true" size={15} /></button></>;
}

export function DiagnosticPlanCard({ plan }: { plan: Plan }) {
  return <PlanCard plan={plan} cta={{ href: "/diagnostico#formulario", label: plan.price.kind === "free" ? "Agendar llamada" : "Solicitar auditoría" }} />;
}

export function WhatsAppHeroLink() {
  return <WhatsAppLink placement="home_hero" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-neonLime/40 px-5 text-neonLime">WhatsApp</WhatsAppLink>;
}
