"use client";

import { useState, type FormEvent } from "react";
import { CANALES, PRESUPUESTOS, SERVICIOS, URGENCIAS } from "../../../../../src/lib/contact/options";
import { collectFieldErrors, leadSchema } from "../../../../../src/lib/contact/schema";

const API_URL = process.env.NEXT_PUBLIC_LEADS_API_URL || "/api/leads";
type FieldErrors = Record<string, string>;

function SelectField({ id, name, label, options, error }: { id: string; name: string; label: string; options: readonly { value: string; label: string }[]; error?: string }) {
  return <label htmlFor={id} className="grid gap-2 text-sm text-white/75">{label}
    <select id={id} name={name} defaultValue="" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue">
      <option value="">Elige una opción</option>{options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
    </select>{error ? <span id={`${id}-error`} className="text-sm text-red-300">{error}</span> : null}
  </label>;
}

function TextField({ id, name, label, error, type = "text", optional = false }: { id: string; name: string; label: string; error?: string; type?: string; optional?: boolean }) {
  return <label htmlFor={id} className="grid gap-2 text-sm text-white/75">{label}{optional ? " (opcional)" : ""}
    <input id={id} name={name} type={type} autoComplete={name === "nombre" ? "name" : name === "empresa" ? "organization" : name === "email" ? "email" : name === "telefono" ? "tel" : undefined} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue" />
    {error ? <span id={`${id}-error`} className="text-sm text-red-300">{error}</span> : null}
  </label>;
}

export function StaticLeadForm() {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const input = {
      servicio: String(form.get("servicio") || ""),
      nombre: String(form.get("nombre") || ""),
      empresa: String(form.get("empresa") || ""),
      sitio: String(form.get("sitio") || ""),
      mensaje: String(form.get("mensaje") || ""),
      email: String(form.get("email") || ""),
      telefono: String(form.get("telefono") || ""),
      presupuesto: String(form.get("presupuesto") || ""),
      urgencia: String(form.get("urgencia") || ""),
      canal: String(form.get("canal") || ""),
      plan: String(form.get("plan") || ""),
      consentimiento: form.get("consentimiento") === "on",
      website: String(form.get("website") || ""),
    };
    const parsed = leadSchema.safeParse(input);
    if (!parsed.success) {
      const nextErrors = collectFieldErrors(parsed.error.issues);
      setErrors(nextErrors);
      setMessage("Revisa los campos marcados.");
      document.getElementById(Object.keys(nextErrors)[0] || "formulario")?.focus();
      return;
    }

    setErrors({});
    setMessage("");
    setPending(true);
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed.data, attribution: {}, turnstileToken: "mock-valid" }),
      });
      const body = await response.json() as { ok?: boolean; message?: string; fieldErrors?: FieldErrors };
      if (response.ok && body.ok) {
        setSuccess(true);
        return;
      }
      setErrors(body.fieldErrors || {});
      setMessage(body.message || "No pudimos registrar tu solicitud en este momento. Envíala por WhatsApp y te respondemos igual.");
    } catch {
      setMessage("Se perdió la conexión al enviar. Revisa tu internet o envíalo por WhatsApp.");
    } finally {
      setPending(false);
    }
  }

  if (success) return <div role="status" className="rounded-2xl border border-neonLime/30 bg-panel p-6 text-white sm:p-8"><h2 className="text-xl font-semibold">Recibimos tu solicitud.</h2><p className="mt-2 text-white/70">Te contactaremos en 1 día hábil. Esta es una confirmación de prueba; no se guardó ni se envió un correo.</p></div>;

  return <form id="static-lead-form" noValidate onSubmit={submit} aria-busy={pending} className="grid gap-5 rounded-2xl border border-white/10 bg-panel p-5 sm:grid-cols-2 sm:p-7">
    <SelectField id="servicio" name="servicio" label="¿Qué necesitas?" options={SERVICIOS} error={errors.servicio} />
    <TextField id="nombre" name="nombre" label="Nombre" error={errors.nombre} />
    <TextField id="empresa" name="empresa" label="Negocio o empresa" error={errors.empresa} />
    <TextField id="sitio" name="sitio" label="Sitio actual" optional error={errors.sitio} />
    <label htmlFor="mensaje" className="grid gap-2 text-sm text-white/75 sm:col-span-2">¿Qué te gustaría mejorar? (opcional)<textarea id="mensaje" name="mensaje" rows={3} aria-invalid={Boolean(errors.mensaje)} aria-describedby={errors.mensaje ? "mensaje-error" : undefined} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue" />{errors.mensaje ? <span id="mensaje-error" className="text-sm text-red-300">{errors.mensaje}</span> : null}</label>
    <TextField id="email" name="email" type="email" label="Correo" error={errors.email} />
    <TextField id="telefono" name="telefono" type="tel" label="Teléfono" optional error={errors.telefono} />
    <SelectField id="presupuesto" name="presupuesto" label="Rango de inversión" options={PRESUPUESTOS} error={errors.presupuesto} />
    <SelectField id="urgencia" name="urgencia" label="¿Cuándo quieres empezar?" options={URGENCIAS} error={errors.urgencia} />
    <SelectField id="canal" name="canal" label="¿Cómo prefieres que te contactemos?" options={CANALES} error={errors.canal} />
    <input type="hidden" name="plan" value="" />
    <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label htmlFor="static-website">No llenar</label><input id="static-website" name="website" tabIndex={-1} autoComplete="off" /></div>
    <label className="flex items-start gap-3 text-sm leading-relaxed text-white/70 sm:col-span-2"><input type="checkbox" name="consentimiento" aria-invalid={Boolean(errors.consentimiento)} className="mt-1 accent-neonLime" /><span>Acepto que XpertaSocial me contacte sobre esta solicitud. Consulta el <a className="underline" href="/aviso-de-privacidad">aviso de privacidad</a>.</span></label>
    {errors.consentimiento ? <p className="text-sm text-red-300 sm:col-span-2">{errors.consentimiento}</p> : null}
    {message ? <p role="alert" className="text-sm text-red-300 sm:col-span-2">{message}</p> : null}
    <button disabled={pending} className="min-h-12 rounded-lg bg-neonBlue px-5 font-semibold text-black disabled:opacity-60 sm:col-span-2">{pending ? "Enviando…" : "Enviar solicitud"}</button>
    <p className="text-xs text-white/45 sm:col-span-2">Prototipo: se validan los mismos campos; Turnstile y Resend están simulados. No se guarda ni se envía ningún correo.</p>
  </form>;
}
