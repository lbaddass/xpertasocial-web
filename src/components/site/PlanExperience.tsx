"use client";

import { useState } from "react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import type { Division, Plan } from "@/config/catalog";
import { divisionUi, quoteHref } from "@/content/divisionUi";
import { PlanCard, PriceTable, SectionHeading } from "./ui";

function PlanTabs({ division }: { division: Division }) {
  const [active, setActive] = useState(Math.max(0, division.plans.findIndex((plan) => plan.recommended)));
  const plan = division.plans[active];
  const accent = divisionUi[division.id].accent;
  return (
    <div>
      <SectionHeading id="planes-titulo" eyebrow="Planes" title="Elige el nivel que encaja contigo." intro="Empieza con lo que necesitas hoy; puedes escalar cuando los datos lo indiquen." tone={accent} />
      <div role="tablist" aria-label={`Planes de ${division.name}`} className="mt-8 flex gap-2 overflow-x-auto rounded-2xl border border-white/10 bg-panel p-2">
        {division.plans.map((item, index) => (
          <button key={item.id} id={`plan-tab-${item.id}`} role="tab" tabIndex={active === index ? 0 : -1} aria-selected={active === index} aria-controls={`plan-panel-${item.id}`} onKeyDown={(event) => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); const delta = event.key === "ArrowRight" ? 1 : -1; const next = (index + delta + division.plans.length) % division.plans.length; setActive(next); document.getElementById(`plan-tab-${division.plans[next].id}`)?.focus(); } }} onClick={() => setActive(index)} className={`min-h-11 shrink-0 rounded-xl px-4 text-sm font-medium transition ${active === index ? "bg-neonLime text-black" : "text-white/70 hover:bg-white/5 hover:text-white"}`}>
            {item.name}
          </button>
        ))}
      </div>
      <div id={`plan-panel-${plan.id}`} role="tabpanel" aria-labelledby={`plan-tab-${plan.id}`} className="mt-4 max-w-xl">
        <PlanCard plan={plan} tone={accent} cta={{ href: quoteHref(divisionUi[division.id].solution, plan.name), label: `Cotizar ${plan.name}` }} />
      </div>
      <details className="mt-5 rounded-2xl border border-white/10 bg-panel">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between px-5 text-sm font-medium text-white">Comparar todos los planes<ChevronDown aria-hidden="true" size={16} className="text-white/60" /></summary>
        <div className="border-t border-white/10 p-3 sm:p-4"><PriceTable plans={division.plans} caption={`Comparativa de planes de ${division.name}`} tone={accent} /></div>
      </details>
    </div>
  );
}

function AmazonRecommender({ division }: { division: Division }) {
  const [investment, setInvestment] = useState(6000);
  const active = investment <= 3000 ? 0 : investment <= 15000 ? 1 : 2;
  const plan = division.plans[active];
  const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(investment);
  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="rounded-2xl border border-white/10 bg-panel p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-white/60">Recomendador de plan</p>
        <h2 className="mt-3 text-2xl font-semibold text-white">¿Cuánto inviertes en Amazon Ads?</h2>
        <p className="mt-2 text-sm text-white/65">Mueve el control para ver qué plan se ajusta al rango de inversión.</p>
        <label htmlFor="amazon-investment" className="mt-6 block text-sm font-medium text-white">Inversión mensual: <span className="font-semibold text-neonAmber">{money} USD</span></label>
        <input id="amazon-investment" type="range" min="500" max="30000" step="500" value={investment} onChange={(event) => setInvestment(Number(event.target.value))} className="mt-4 w-full accent-[#ffb547]" />
        <div className="mt-2 flex justify-between font-mono text-[10px] text-white/50"><span>500 USD</span><span>3,000</span><span>15,000</span><span>30,000+</span></div>
        <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/65">La sugerencia usa los límites de inversión publicados en cada plan. La cotización final se confirma según productos y marketplaces.</p>
      </div>
      <div>
        <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-neonAmber"><Check aria-hidden="true" size={15} />Te recomendamos</div>
        <PlanCard plan={plan} tone="amber" cta={{ href: quoteHref("Amazon Ads", plan.name), label: `Cotizar ${plan.name}` }} />
        <details className="mt-4 rounded-2xl border border-white/10 bg-panel">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between px-5 text-sm font-medium text-white">Comparar los tres planes<ChevronDown aria-hidden="true" size={16} className="text-white/60" /></summary>
          <div className="border-t border-white/10 p-3 sm:p-4"><PriceTable plans={division.plans} caption="Comparativa de planes de Amazon Ads" tone="amber" /></div>
        </details>
      </div>
    </div>
  );
}

export function PlanExperience({ division }: { division: Division }) {
  return division.id === "amazon-ads" ? <AmazonRecommender division={division} /> : <PlanTabs division={division} />;
}

export function IntegratedPlanCard({ plan }: { plan: Plan }) {
  return <PlanCard plan={plan} cta={{ href: `${quoteHref("Sistema integrado (varias piezas)")}&plan=${encodeURIComponent(plan.name)}`, label: `Cotizar ${plan.name}` }} />;
}

export function PlanJumpLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm text-white transition hover:border-neonBlue/50 hover:text-neonBlue">{children}<ArrowRight aria-hidden="true" size={15} /></a>;
}
