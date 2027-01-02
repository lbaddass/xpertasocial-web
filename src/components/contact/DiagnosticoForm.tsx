"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { submitLead } from "@/app/diagnostico/actions";
import { getAttribution } from "@/lib/contact/attribution";
import { pushDataLayer } from "@/lib/contact/datalayer";
import {
  CANALES,
  PRESUPUESTOS,
  SERVICIOS,
  URGENCIAS,
  labelOf,
  type Option,
} from "@/lib/contact/options";
import { STEP_FIELDS, collectFieldErrors, leadSchema } from "@/lib/contact/schema";
import { leadWhatsappUrl } from "@/lib/contact/whatsapp";
import { SuccessPanel } from "./SuccessPanel";
import { isConfirmedLeadDelivery } from "@/lib/leads/policy";

const ACCENT = "#c6ff00";
const cls = {
  card: "relative rounded-2xl border border-white/15 bg-[#0e1114]/95 p-4 shadow-[0_0_40px_-20px_rgba(0,220,238,0.3)] sm:p-6",
  label: "mb-1.5 block text-base font-medium text-white/85",
  input:
    "min-h-12 w-full rounded-md border border-white/15 bg-black/40 px-3 py-2.5 text-base text-white placeholder:text-white/45 outline-none transition focus:border-[#c6ff00]/70 focus:ring-2 focus:ring-[#c6ff00]/20 aria-[invalid=true]:border-red-400/80",
  hint: "mt-1.5 text-sm leading-5 text-white/70",
  error: "mt-1.5 text-sm leading-5 text-red-200",
  primary:
    "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-[#c6ff00] px-4 py-3 text-base font-semibold text-black shadow-[0_0_24px_-6px_rgba(198,255,0,0.42)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c6ff00] disabled:cursor-not-allowed disabled:opacity-60",
  secondary:
    "inline-flex min-h-11 items-center justify-center rounded-md border border-white/20 px-4 py-3 text-base text-white/85 transition hover:border-white/40 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60",
  chipOn: "border-[#c6ff00] bg-[#c6ff00]/10 text-white",
  chipOff: "border-white/10 bg-black/30 text-white/75 hover:border-white/25",
};

type Values = {
  servicio: string;
  nombre: string;
  empresa: string;
  sitio: string;
  mensaje: string;
  email: string;
  telefono: string;
  presupuesto: string;
  urgencia: string;
  canal: string;
  consentimiento: boolean;
  website: string;
};

const EMPTY: Values = {
  servicio: "",
  nombre: "",
  empresa: "",
  sitio: "",
  mensaje: "",
  email: "",
  telefono: "",
  presupuesto: "",
  urgencia: "",
  canal: "whatsapp",
  consentimiento: false,
  website: "",
};

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export type CampaignVariant = "web" | "seo" | "general";
type Props = { defaultServicio?: string; plan?: string; variant?: CampaignVariant; ctaLabel?: string };

const WEB_PACKAGES = [
  { label: "Landing Express", price: "desde $2,000", service: "web" },
  { label: "Landing Pro", price: "desde $4,000", service: "web" },
  { label: "Sitio corporativo", price: "desde $7,500", service: "web" },
  { label: "Tienda Shopify", price: "desde $9,000", service: "ecommerce" },
  { label: "Aún no lo sé", price: "", service: "no-se" },
] as const;

export function DiagnosticoForm({ defaultServicio = "", plan: planProp = "", variant = "general", ctaLabel = "Solicitar mi diagnóstico" }: Props) {
  const requestedPackage = WEB_PACKAGES.find((item) => item.label === planProp);
  const initialPlan = variant === "web" ? requestedPackage?.label ?? WEB_PACKAGES[2].label : planProp;
  const [step, setStep] = useState<1 | 2>(1);
  const [values, setValues] = useState<Values>({ ...EMPTY, servicio: requestedPackage?.service ?? defaultServicio });
  const [packageIndex, setPackageIndex] = useState(() => {
    const existing = WEB_PACKAGES.findIndex((item) => item.label === initialPlan);
    return existing >= 0 ? existing : 2;
  });
  const [plan, setPlan] = useState(initialPlan);
  const [showServiceOptions, setShowServiceOptions] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<{ message: string; whatsappUrl?: string } | null>(
    null,
  );
  const [token, setToken] = useState(SITE_KEY ? "" : "dev");
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState<{ folio: string; whatsappUrl: string } | null>(null);

  const started = useRef(false);
  const firstRender = useRef(true);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const turnstileRef = useRef<TurnstileInstance>(null);

  // Conserva planes antiguos de enlaces internos; el servicio de la variante ya llegó desde servidor.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const p = qs.get("plan");
    if (p && !planProp) setPlan(p.slice(0, 80));
  }, [planProp]);

  // Al cambiar de paso, el foco va al encabezado para lectores de pantalla y teclado.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  function update<K extends keyof Values>(key: K, value: Values[K]) {
    if (!started.current) {
      started.current = true;
      pushDataLayer({ event: "lead_form_start", servicio: values.servicio || undefined, plan });
    }
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  }

  function validate(fields: readonly string[]) {
    const r = leadSchema.safeParse({ ...values, plan });
    if (r.success) return {};
    const all = collectFieldErrors(r.error.issues);
    return Object.fromEntries(Object.entries(all).filter(([k]) => fields.includes(k)));
  }

  function focusField(key: string) {
    requestAnimationFrame(() => document.getElementById(`f-${key}`)?.focus());
  }

  function goToStep2() {
    const e = validate(STEP_FIELDS[1]);
    if (Object.keys(e).length) {
      setErrors(e);
      focusField(Object.keys(e)[0]);
      return;
    }
    setErrors({});
    setStep(2);
    pushDataLayer({ event: "lead_form_step", step: 2, servicio: values.servicio, plan });
  }

  async function handleSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (step === 1) return goToStep2();
    if (pending) return;

    const e = validate([...STEP_FIELDS[1], ...STEP_FIELDS[2]]);
    if (Object.keys(e).length) {
      setErrors(e);
      const first = Object.keys(e)[0];
      if ((STEP_FIELDS[1] as readonly string[]).includes(first)) setStep(1);
      focusField(first);
      return;
    }
    if (!token) {
      setFormError({ message: "Estamos verificando tu conexión. Intenta de nuevo en un momento." });
      return;
    }

    setFormError(null);
    setPending(true);
    try {
      const interest = variant === "web" && plan ? `Interés: ${plan}` : "";
      const details = values.mensaje.trim();
      const message = [interest, details].filter(Boolean).join("\n").slice(0, 600);
      const res = await submitLead({ ...values, mensaje: message, plan }, token, getAttribution());
      if (res.ok && res.delivered === true && isConfirmedLeadDelivery(res)) {
        if (res.leadId !== "ok") pushDataLayer({
          event: "generate_lead",
          lead_id: res.leadId,
          event_id: res.leadId, // mismo ID que Meta CAPI para deduplicar
          servicio: values.servicio,
          plan,
          presupuesto: values.presupuesto,
          canal: values.canal,
        });
        window.dispatchEvent(new Event("xs-diagnostic-lead-confirmed"));
        setSuccess({ folio: res.folio, whatsappUrl: res.whatsappUrl });
        return;
      }
      if (res.ok) {
        setFormError({
          message: "No pudimos confirmar el registro de tu solicitud. Intenta de nuevo o escríbenos por WhatsApp.",
          whatsappUrl: leadWhatsappUrl({ ...values, plan }),
        });
        return;
      }
      setErrors(res.fieldErrors ?? {});
      const firstField = res.fieldErrors ? Object.keys(res.fieldErrors)[0] : undefined;
      if (firstField && (STEP_FIELDS[1] as readonly string[]).includes(firstField)) setStep(1);
      setFormError({ message: res.error, whatsappUrl: res.whatsappUrl });
      turnstileRef.current?.reset();
      if (SITE_KEY) setToken("");
    } catch {
      setFormError({
        message: "Se perdió la conexión al enviar. Revisa tu internet o envíalo por WhatsApp.",
        whatsappUrl: leadWhatsappUrl({ ...values, plan }),
      });
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <SuccessPanel
        nombre={values.nombre}
        email={values.email}
        canal={values.canal}
        folio={success.folio}
        whatsappUrl={success.whatsappUrl}
        simpleConfirmation
      />
    );
  }

  const phoneRequired = values.canal === "whatsapp" || values.canal === "llamada";

  return (
    <form onSubmit={handleSubmit} noValidate className={cls.card} aria-busy={pending}>
      {/* Progreso */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm text-white/70">
          <span>Paso {step} de 2</span>
          <span>{step === 1 ? "Tu proyecto" : "Cómo contactarte"}</span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5" aria-hidden>
          <span className="h-1 rounded-full" style={{ background: ACCENT }} />
          <span
            className="h-1 rounded-full transition-colors"
            style={{ background: step === 2 ? ACCENT : "rgba(255,255,255,0.1)" }}
          />
        </div>
      </div>

      <h2 ref={headingRef} tabIndex={-1} className="mb-4 scroll-mt-20 text-lg font-semibold text-white outline-none">
        {step === 1 ? "Cuéntanos qué necesitas" : "¿Cómo te contactamos?"}
      </h2>

      {/* Honeypot */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="f-website">No llenar</label>
        <input
          id="f-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) => update("website", e.target.value)}
        />
      </div>

      {step === 1 ? (
        <div className="space-y-5">
          {variant === "general" ? (
            <Field id="f-servicio" label="¿Qué necesitas?" error={errors.servicio}>
              <select id="f-servicio" value={values.servicio} onChange={(e) => update("servicio", e.target.value)} className={cls.input} aria-invalid={!!errors.servicio}>
                <option value="">Selecciona una opción</option>
                {SERVICIOS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </Field>
          ) : variant === "web" ? (
            <div>
              <p className={cls.label}>Tipo de proyecto</p>
              <div className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-white/15 bg-black/30 px-3">
                <span className="min-w-0 text-base font-medium text-white">{WEB_PACKAGES[packageIndex].label}<span className="ml-2 text-sm font-normal text-white/60">{WEB_PACKAGES[packageIndex].price}</span></span>
                <button type="button" className="min-h-11 shrink-0 px-2 text-base font-medium text-[#c6ff00] underline underline-offset-4" aria-expanded={showServiceOptions} onClick={() => setShowServiceOptions((open) => !open)}>Cambiar</button>
              </div>
              {showServiceOptions ? <div className="mt-2 grid gap-2 sm:grid-cols-2" role="group" aria-label="Opciones de sitio web">
                {WEB_PACKAGES.map((item, index) => <button key={item.label} type="button" aria-pressed={index === packageIndex} className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm ${index === packageIndex ? "border-[#c6ff00]/70 bg-[#c6ff00]/10 text-white" : "border-white/15 text-white/80"}`} onClick={() => { setPackageIndex(index); setPlan(item.label); update("servicio", item.service); setShowServiceOptions(false); }}>{item.label}{item.price ? <span className="ml-1 text-white/60">· {item.price} MXN + IVA</span> : null}</button>)}
              </div> : null}
            </div>
          ) : (
            <div>
              <p className={cls.label}>Servicio</p>
              <div className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-white/15 bg-black/30 px-3">
                <span className="text-base font-medium text-white">{labelOf(SERVICIOS, values.servicio)}</span>
                <button type="button" className="min-h-11 shrink-0 px-2 text-base font-medium text-[#c6ff00] underline underline-offset-4" aria-expanded={showServiceOptions} onClick={() => setShowServiceOptions((open) => !open)}>Cambiar</button>
              </div>
              {showServiceOptions ? <Field id="f-servicio" label="Elige otro servicio" error={errors.servicio}><select id="f-servicio" value={values.servicio} onChange={(e) => { update("servicio", e.target.value); setShowServiceOptions(false); }} className={cls.input}>{SERVICIOS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field> : null}
            </div>
          )}
          {plan && variant !== "web" ? <p className="text-sm text-white/70">Plan de interés: {plan}</p> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="f-nombre" label="Nombre" error={errors.nombre}>
              <input
                id="f-nombre"
                className={cls.input}
                autoComplete="name"
                value={values.nombre}
                onChange={(e) => update("nombre", e.target.value)}
                aria-invalid={!!errors.nombre}
                aria-describedby={errors.nombre ? "f-nombre-error" : undefined}
              />
            </Field>
            <Field id="f-empresa" label="Negocio o empresa" error={errors.empresa}>
              <input
                id="f-empresa"
                className={cls.input}
                autoComplete="organization"
                value={values.empresa}
                onChange={(e) => update("empresa", e.target.value)}
                aria-invalid={!!errors.empresa}
                aria-describedby={errors.empresa ? "f-empresa-error" : undefined}
              />
            </Field>
          </div>

          <button type="submit" className={cls.primary}>
            Continuar
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-base leading-5 text-white/75">
            {labelOf(SERVICIOS, values.servicio)} para{" "}
            <span className="text-white/85">{values.empresa}</span>.{" "}
            <button
              type="button"
              onClick={() => setStep(1)}
            className="inline-flex min-h-11 items-center px-1 underline underline-offset-2 hover:text-white"
            >
              Editar
            </button>
          </p>

          <ChoiceGroup
            name="canal"
            legend="Prefiero que me contacten por"
            options={CANALES}
            value={values.canal}
            onChange={(v) => update("canal", v)}
            error={errors.canal}
            columns="grid-cols-2 sm:grid-cols-3"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="f-telefono" label="WhatsApp o teléfono" optional={!phoneRequired} hint="10 dígitos o incluye la lada." error={errors.telefono}>
              <input id="f-telefono" type="tel" className={cls.input} autoComplete="tel" inputMode="tel" placeholder="55 1234 5678" value={values.telefono} onChange={(e) => update("telefono", e.target.value)} aria-invalid={!!errors.telefono} aria-describedby={errors.telefono ? "f-telefono-error" : "f-telefono-hint"} />
            </Field>
            <Field id="f-email" label="Correo" error={errors.email}>
              <input
                id="f-email"
                type="email"
                className={cls.input}
                autoComplete="email"
                inputMode="email"
                placeholder="nombre@empresa.com"
                value={values.email}
                onChange={(e) => update("email", e.target.value)}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "f-email-error" : undefined}
              />
            </Field>
          </div>

          <ChoiceGroup name="presupuesto" legend="Inversión aproximada" options={PRESUPUESTOS} value={values.presupuesto} onChange={(v) => update("presupuesto", v)} error={errors.presupuesto} columns="grid-cols-2" />
          <ChoiceGroup name="urgencia" legend="¿Cuándo quieres empezar?" options={URGENCIAS} value={values.urgencia} onChange={(v) => update("urgencia", v)} error={errors.urgencia} columns="grid-cols-2" />

          <details className="group rounded-lg border border-white/15 bg-black/20 p-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-base font-medium text-white [&::-webkit-details-marker]:hidden">Agregar detalles (opcional)<span aria-hidden="true" className="text-[#c6ff00]">+</span></summary>
            <div className="mt-3 space-y-3">
              <Field id="f-sitio" label="Sitio web o tienda actual" optional hint="Si ya tienes uno, nos ayuda a preparar el diagnóstico." error={errors.sitio}><input id="f-sitio" className={cls.input} inputMode="url" autoComplete="url" placeholder="tuempresa.com" value={values.sitio} onChange={(e) => update("sitio", e.target.value)} aria-invalid={!!errors.sitio} aria-describedby={errors.sitio ? "f-sitio-error" : "f-sitio-hint"} /></Field>
              <Field id="f-mensaje" label="Cuéntanos más" optional error={errors.mensaje}><textarea id="f-mensaje" rows={3} className={`${cls.input} resize-y`} placeholder="Objetivo, contexto o preguntas" value={values.mensaje} onChange={(e) => update("mensaje", e.target.value)} aria-invalid={!!errors.mensaje} aria-describedby={errors.mensaje ? "f-mensaje-error" : undefined} /></Field>
            </div>
          </details>

          <div>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-base leading-6 text-white/80">
              <input
                id="f-consentimiento"
                type="checkbox"
                checked={values.consentimiento}
                onChange={(e) => update("consentimiento", e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#c6ff00]"
                aria-invalid={!!errors.consentimiento}
                aria-describedby={errors.consentimiento ? "f-consentimiento-error" : undefined}
              />
              <span>
                Autorizo a XpertaSocial a usar estos datos para contactarme sobre mi solicitud,
                según el{" "}
                <Link
                  href="/aviso-de-privacidad"
                  target="_blank"
                  className="underline underline-offset-2 hover:text-white"
                >
                  aviso de privacidad
                </Link>
                .
              </span>
            </label>
            {errors.consentimiento ? (
              <p id="f-consentimiento-error" className={cls.error}>
                {errors.consentimiento}
              </p>
            ) : null}
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-100"
            >
              {formError.message}
              {formError.whatsappUrl ? (
                <>
                  {" "}
                  <a
                    href={formError.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2"
                  >
                    Enviar por WhatsApp
                  </a>
                </>
              ) : null}
            </div>
          ) : null}

          <div className="flex gap-3">
            <button type="button" className={cls.secondary} onClick={() => setStep(1)}>
              Atrás
            </button>
            <button type="submit" className={cls.primary} disabled={pending}>
              {pending ? (
                <>
                  <span
                    aria-hidden
                    className="h-4 w-4 animate-spin rounded-full border-2 border-black/30 border-t-black"
                  />
                  Enviando solicitud…
                </>
              ) : (
                ctaLabel
              )}
            </button>
          </div>
        </div>
      )}

      {/* Turnstile en modo "solo si hace falta": casi nadie ve un reto. */}
      {SITE_KEY ? (
        <div className="mt-4 flex justify-center empty:hidden">
          <Turnstile
            ref={turnstileRef}
            siteKey={SITE_KEY}
            onSuccess={setToken}
            onExpire={() => setToken("")}
            onError={() => setToken("")}
            options={{ theme: "dark", language: "es", appearance: "interaction-only", size: "flexible" }}
          />
        </div>
      ) : null}

      <p className="mt-4 text-center text-base leading-6 text-white/75">
        Respuesta en 1 día hábil. ¿Prefieres escribirnos?{" "}
        <a
          href={leadWhatsappUrl({ ...values, plan })}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center px-1 underline underline-offset-2 hover:text-white"
          onClick={() => pushDataLayer({ event: "contact_click", channel: "whatsapp", location: "form" })}
        >
          Escríbenos por WhatsApp
        </a>
      </p>
    </form>
  );
}

/* ---------- piezas de UI ---------- */

function Field({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={cls.label}>
        {label}
        {optional ? (
          <span className="ml-1.5 normal-case tracking-normal text-white/65">(opcional)</span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={cls.error}>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={cls.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function ChoiceGroup({
  name,
  legend,
  options,
  value,
  onChange,
  error,
  columns = "sm:grid-cols-2",
}: {
  name: string;
  legend: string;
  options: readonly Option[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
  columns?: string;
}) {
  return (
    <fieldset aria-describedby={error ? `f-${name}-error` : undefined}>
      <legend className={cls.label}>{legend}</legend>
      <div className={`grid grid-cols-1 gap-2 ${columns}`}>
        {options.map((o, i) => {
          const checked = value === o.value;
          return (
            <label
              key={o.value}
              className={`flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-md border px-2 py-2.5 text-center text-base leading-tight transition focus-within:ring-2 focus-within:ring-[#c6ff00]/40 ${
                checked ? cls.chipOn : cls.chipOff
              } ${error && !value ? "border-red-400/50" : ""}`}
            >
              <input
                id={i === 0 ? `f-${name}` : undefined}
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={`h-3.5 w-3.5 shrink-0 rounded-full border transition ${
                  checked ? "border-[#c6ff00] bg-[#c6ff00]" : "border-white/30"
                }`}
              />
              {o.label}
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={`f-${name}-error`} className={cls.error}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
