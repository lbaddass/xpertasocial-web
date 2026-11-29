"use client";

import { useEffect, useState } from "react";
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
      <div className="relative mx-auto grid max-w-content gap-10 px-5 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:px-8 lg:py-20 xl:px-12">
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
  const tones = ["lime", "amber", "cyan", "pink"] as const;
  return (
    <div>
      <div role="tablist" aria-label="Diagnósticos disponibles" className="flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-panel p-1 lg:hidden">
        {entryDiagnostics.map((item, index) => <button key={item.id} type="button" role="tab" tabIndex={active === index ? 0 : -1} id={`diagnostic-tab-${item.id}`} aria-selected={active === index} aria-controls={`diagnostic-panel-${item.id}`} onKeyDown={(event) => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); const delta = event.key === "ArrowRight" ? 1 : -1; const next = (index + delta + entryDiagnostics.length) % entryDiagnostics.length; setActive(next); document.getElementById(`diagnostic-tab-${entryDiagnostics[next].id}`)?.focus(); } }} onClick={() => setActive(index)} className={`min-h-10 shrink-0 rounded-lg px-3 text-xs font-medium transition sm:text-sm ${active === index ? "bg-neonLime font-semibold text-black" : "text-white/65 hover:bg-white/5 hover:text-white"}`}>{index === 0 ? "Llamada gratis" : item.name.replace("Auditoría de ", "")}</button>)}
      </div>
      <div id={`diagnostic-panel-${plan.id}`} role="tabpanel" aria-labelledby={`diagnostic-tab-${plan.id}`} className="mt-4 lg:hidden">
        <Card highlight={active === 0} tone={active === 0 ? "lime" : (["cyan", "amber", "lime", "pink"] as const)[active]} className="mx-auto max-w-2xl p-5 sm:p-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-neonLime">{active === 0 ? "Diagnóstico sin costo" : "Auditoría"}</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3"><h3 className="text-xl font-semibold text-white">{plan.name}</h3><PriceTag price={plan.price} /></div>
          <p className="mt-1 text-sm text-white/55">{plan.note}</p>
          {plan.features ? <FeatureList items={plan.features} tone={active === 0 ? "lime" : (["cyan", "amber", "lime", "pink"] as const)[active]} /> : null}
          <ButtonLink href="/diagnostico#formulario" className="mt-5 w-full">{active === 0 ? "Agendar esta semana" : "Solicitar auditoría"}</ButtonLink>
        </Card>
      </div>
      <div className="hidden gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-4 lg:items-stretch">
        {entryDiagnostics.map((item, index) => <div key={item.id} className={`h-full ${index === 1 ? "rounded-2xl ring-1 ring-neonAmber/55" : ""}`}>
          <PlanCard plan={item} tone={tones[index]} className="h-full" cta={{ href: "/diagnostico#formulario", label: item.price.kind === "free" ? "Agendar llamada" : "Solicitar auditoría" }} />
        </div>)}
      </div>
    </div>
  );
}

const routeForDivision: Record<Division["id"], string> = {
  "amazon-ads": "/amazon-ads", "google-ads": "/google-ads", web: "/diseno-paginas-web", "seo-geo-aeo": "/seo-geo-aeo",
};

export function ServiceAccordion() {
  const [active, setActive] = useState<Division["id"] | null>(divisions[0]?.id ?? null);
  useEffect(() => {
    const activateHash = () => {
      if (!window.matchMedia("(min-width: 1024px)").matches) return;
      const id = window.location.hash.slice(1) as Division["id"];
      if (divisions.some((division) => division.id === id)) setActive(id);
    };
    activateHash();
    window.addEventListener("hashchange", activateHash);
    return () => window.removeEventListener("hashchange", activateHash);
  }, []);
  const activeDivision = divisions.find((division) => division.id === active) ?? divisions[0];
  const activeUi = divisionUi[activeDivision.id];
  const activeBenefits = activeDivision.plans.find((item) => item.recommended)?.features ?? activeDivision.plans[0].features ?? [];
  const selectDivision = (id: Division["id"]) => {
    setActive(id);
    window.history.replaceState(null, "", `#${id}`);
  };
  return <>
    <div className="space-y-2 lg:hidden">
    {divisions.map((division) => {
      const expanded = active === division.id;
      const ui = divisionUi[division.id];
      return <article key={division.id} className={`rounded-2xl border bg-panel transition-colors ${expanded ? `${ui.accent === "amber" ? "border-neonAmber/50" : ui.accent === "pink" ? "border-neonPink/50" : ui.accent === "lime" ? "border-neonLime/50" : "border-neonBlue/50"}` : "border-white/10"}`}>
        <button type="button" aria-expanded={expanded} onClick={() => setActive(expanded ? null : division.id)} className="flex min-h-[68px] w-full items-center justify-between gap-4 px-4 py-3 text-left sm:px-5">
          <span className="flex min-w-0 items-center gap-3"><span className="font-mono text-xs text-neonLime">{division.number}</span><span className="min-w-0"><span className="block font-semibold text-white">{division.name}</span><span className="block truncate text-xs text-white/55">{entryPrice(division.plans[0])}</span></span></span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-white/70">{expanded ? <ChevronDown aria-hidden="true" size={16} /> : <Plus aria-hidden="true" size={16} />}</span>
        </button>
        {expanded ? <div className="border-t border-white/10 px-4 pb-5 pt-4 sm:px-5">
          <h3 className="text-lg font-semibold leading-tight text-white sm:text-xl">{division.headline}</h3><p className="mt-2 text-sm leading-relaxed text-white/65">{division.summary}</p>
          <ul className="mt-4 space-y-2">{(division.plans.find((item) => item.recommended)?.features ?? division.plans[0].features ?? []).slice(0, 3).map((feature) => <li key={feature} className="flex gap-2 text-sm text-white/70"><Check aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-neonLime" />{feature}</li>)}</ul>
          <div className="mt-5 grid grid-cols-2 gap-2"><Link href={routeForDivision[division.id]} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-white/15 px-3 text-sm text-white">Ver planes<ArrowRight aria-hidden="true" size={14} /></Link><Link href={quoteHref(ui.solution)} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-neonLime px-3 text-sm font-semibold text-black">Cotizar<ArrowRight aria-hidden="true" size={14} /></Link></div>
        </div> : null}
      </article>;
    })}
    </div>
    <div className="hidden gap-6 lg:grid lg:grid-cols-12">
      <div role="tablist" aria-label="Divisiones" aria-orientation="vertical" className="space-y-2 lg:col-span-4 lg:sticky lg:top-36 lg:self-start">
        {divisions.map((division) => {
          const selected = active === division.id;
          const ui = divisionUi[division.id];
          const accentBorder = ui.accent === "amber" ? "border-neonAmber/50" : ui.accent === "pink" ? "border-neonPink/50" : ui.accent === "lime" ? "border-neonLime/50" : "border-neonBlue/50";
          return <button key={division.id} id={division.id} type="button" role="tab" aria-selected={selected} aria-controls="division-desktop-panel" tabIndex={selected ? 0 : -1} onClick={() => selectDivision(division.id)} onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            const delta = event.key === "ArrowDown" ? 1 : -1;
            const nextIndex = (divisions.findIndex((item) => item.id === division.id) + delta + divisions.length) % divisions.length;
            const next = divisions[nextIndex];
            selectDivision(next.id);
            document.getElementById(next.id)?.focus();
          }} className={`flex min-h-[76px] w-full lg:scroll-mt-36 items-center justify-between gap-3 rounded-2xl border px-4 text-left transition ${selected ? `${accentBorder} bg-panel2` : "border-white/10 bg-panel hover:border-white/20"}`}>
            <span className="flex items-center gap-3"><span className="font-mono text-xs text-neonLime">{division.number}</span><span><span className="block font-semibold text-white">{division.name}</span><span className="mt-1 block text-xs text-white/55">{entryPrice(division.plans[0])}</span></span></span><ChevronRight aria-hidden="true" size={16} className="shrink-0 text-white/45" />
          </button>;
        })}
      </div>
      <section key={activeDivision.id} id="division-desktop-panel" role="tabpanel" aria-labelledby={activeDivision.id} className="min-w-0 rounded-2xl border border-white/10 bg-panel p-6 xl:p-8 lg:col-span-8">
        <p className={`font-mono text-[10px] uppercase tracking-[0.18em] ${activeUi.accent === "amber" ? "text-neonAmber" : activeUi.accent === "pink" ? "text-neonPink" : activeUi.accent === "lime" ? "text-neonLime" : "text-neonBlue"}`}>{activeDivision.eyebrow}</p>
        <h3 className="mt-3 max-w-[24ch] text-2xl font-semibold leading-tight text-white xl:text-3xl">{activeDivision.headline}</h3>
        <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-white/65">{activeDivision.summary}</p>
        <ul className="mt-5 grid gap-x-5 gap-y-2 md:grid-cols-2">{activeBenefits.slice(0, 3).map((feature) => <li key={feature} className="flex gap-2 text-sm text-white/75"><Check aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-neonLime" />{feature}</li>)}</ul>
        <div className="mt-6 flex flex-wrap gap-3"><Link href={routeForDivision[activeDivision.id]} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 px-4 text-sm text-white transition hover:border-white/30">Ver planes<ArrowRight aria-hidden="true" size={15} /></Link><Link href={quoteHref(activeUi.solution)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-neonLime px-5 text-sm font-semibold text-black transition hover:brightness-105">Cotizar<ArrowRight aria-hidden="true" size={15} /></Link></div>
        <p className="mt-5 border-t border-white/10 pt-4 text-xs leading-relaxed text-white/50">{activeDivision.currency === "USD" ? "Precios en USD." : "Precios en MXN + IVA."} Alcances completos en la página del servicio.</p>
      </section>
    </div>
  </>;
}

function entryPrice(plan: Plan): string {
  const label = formatPrice(plan.price);
  return label.startsWith("Desde ") ? label : `Desde ${label}`;
}

export function HorizontalStages() {
  return <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-3 sm:mx-0 sm:px-0 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0 lg:pb-0 xl:grid-cols-4 xl:gap-2">{systemStages.map((stage, index) => <article key={stage.n} className={`neon-card-hover w-[min(82vw,19rem)] shrink-0 snap-start rounded-2xl border border-white/10 bg-panel p-5 sm:w-72 lg:w-auto xl:border-0 xl:bg-transparent xl:p-2 ${index < systemStages.length - 1 ? "desktop-stage-connector" : ""}`}><p className="font-mono text-[10px] uppercase tracking-[0.15em] text-neonLime"><span className="xl:hidden">{stage.n} · {stage.title}</span><span className="hidden items-center gap-3 xl:inline-flex"><span className="desktop-stage-number inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neonLime/30 bg-void text-neonLime">{stage.n}</span>{stage.title}</span></p><p className="mt-3 text-sm leading-relaxed text-white/70">{stage.text}</p></article>)}</div>;
}

export function PackagesCarousel() {
  const amazonVendorCard = <Card className="flex h-full flex-col justify-between border-neonAmber/30 bg-neonAmber/5 p-6"><div><p className="font-mono text-xs uppercase tracking-[0.18em] text-neonAmber">Para vendedores en Amazon</p><h3 className="mt-3 text-xl font-semibold text-white">Combina campañas y tráfico propio.</h3><p className="mt-3 text-sm leading-relaxed text-white/70">Integramos Sponsored Ads, una landing externa y Google Ads para llevar tráfico propio a tus productos.</p></div><Link href={quoteHref("Amazon Ads")} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-neonAmber/35 px-4 text-sm font-medium text-neonAmber transition hover:bg-neonAmber/10">Pedir auditoría de Amazon<ArrowRight aria-hidden="true" size={15} /></Link></Card>;
  return <>
    <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:hidden">{integratedSystems.map((plan) => <div key={plan.id} className="w-[min(84vw,22rem)] shrink-0 snap-start sm:w-auto"><PlanCard plan={plan} cta={{ href: quoteHref("Sistema integrado (varias piezas)", plan.name), label: "Ver qué incluye" }} /></div>)}</div>
    <div className="hidden gap-5 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:overflow-visible lg:pt-3">{integratedSystems.map((plan) => <div key={plan.id} className={`min-w-0 ${plan.recommended ? "xl:scale-[1.02]" : ""}`}><PlanCard plan={plan} cta={{ href: quoteHref("Sistema integrado (varias piezas)", plan.name), label: "Ver qué incluye" }} /></div>)}{amazonVendorCard}</div>
  </>;
}

export function CommitmentsPreview() {
  const [all, setAll] = useState(false);
  return <><ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{commitments.map((item, index) => <li key={item.title} className={!all && index >= 3 ? "hidden lg:block" : ""}><Card className="h-full p-5"><Check aria-hidden="true" size={17} className="text-neonLime" /><h3 className="mt-3 font-semibold text-white">{item.title}</h3><p className="mt-1 text-sm leading-relaxed text-white/60">{item.text}</p></Card></li>)}</ul><button type="button" onClick={() => setAll((value) => !value)} className="mt-4 flex min-h-11 w-full items-center justify-center rounded-xl border border-white/15 text-sm text-white/75 transition hover:border-white/30 hover:text-white lg:hidden">{all ? "Ver menos" : "Ver todos los compromisos"}</button></>;
}

export function FaqPreview() {
  const [all, setAll] = useState(false);
  return <><Faq items={generalFaq} previewCount={4} showAll={all} desktopColumns /><button type="button" onClick={() => setAll((value) => !value)} className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm text-white/65 underline underline-offset-4 hover:text-white lg:hidden">{all ? "Ver menos" : `Ver las ${generalFaq.length} preguntas`}<ChevronRight aria-hidden="true" size={15} /></button></>;
}

export function DiagnosticPlanCard({ plan }: { plan: Plan }) {
  return <PlanCard plan={plan} cta={{ href: "/diagnostico#formulario", label: plan.price.kind === "free" ? "Agendar llamada" : "Solicitar auditoría" }} />;
}

export function WhatsAppHeroLink() {
  return <WhatsAppLink placement="home_hero" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-neonLime/40 px-5 text-neonLime">WhatsApp</WhatsAppLink>;
}
