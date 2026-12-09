"use client";

import { useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_LEADS_API_URL || "https://xpertasocial-leads-api-preview.workers.dev/api/leads";

export function StaticLeadForm() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<"ok" | "error" | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setResult(null);
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") || ""),
      company: String(form.get("company") || ""),
      email: String(form.get("email") || ""),
      phone: String(form.get("phone") || ""),
      service: String(form.get("service") || ""),
      message: String(form.get("message") || ""),
      consent: form.get("consent") === "on",
      website: String(form.get("website") || ""),
      turnstileToken: "mock-valid",
    };
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setResult(response.ok ? "ok" : "error");
    } catch {
      setResult("error");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-white/10 bg-panel p-5 sm:p-7">
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="static-website">No llenar</label><input id="static-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="grid gap-2 text-sm text-white/75">Nombre<input required name="name" autoComplete="name" maxLength={120} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue" /></label>
      <label className="grid gap-2 text-sm text-white/75">Negocio o empresa<input required name="company" autoComplete="organization" maxLength={160} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue" /></label>
      <label className="grid gap-2 text-sm text-white/75">Correo<input required type="email" name="email" autoComplete="email" maxLength={254} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue" /></label>
      <label className="grid gap-2 text-sm text-white/75">Teléfono (opcional)<input type="tel" name="phone" autoComplete="tel" maxLength={32} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue" /></label>
      <label className="grid gap-2 text-sm text-white/75">¿Qué necesitas?
        <select required name="service" className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue">
          <option value="">Elige una opción</option><option value="sitio-web">Sitio web o landing page</option><option value="tienda">Tienda en línea</option><option value="google-ads">Google Ads</option><option value="amazon-ads">Amazon Ads</option><option value="seo">SEO, GEO y AEO</option><option value="otro">Otro</option>
        </select>
      </label>
      <label className="grid gap-2 text-sm text-white/75">Mensaje<textarea name="message" rows={4} maxLength={2000} className="rounded-md border border-white/15 bg-black/40 p-3 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue" /></label>
      <label className="flex items-start gap-3 text-sm leading-relaxed text-white/65"><input required type="checkbox" name="consent" className="mt-1 accent-neonLime" /><span>Acepto que XpertaSocial me contacte sobre esta solicitud. Consulta el <a className="underline" href="/aviso-de-privacidad">aviso de privacidad</a>.</span></label>
      <button disabled={pending} className="min-h-12 rounded-lg bg-neonBlue px-5 font-semibold text-black disabled:opacity-60">{pending ? "Enviando…" : "Enviar solicitud"}</button>
      {result === "ok" && <p role="status" className="text-sm text-neonLime">La solicitud llegó al Worker simulado.</p>}
      {result === "error" && <p role="alert" className="text-sm text-red-300">No se pudo contactar el Worker de prueba.</p>}
      <p className="text-xs text-white/45">Prototipo: token Turnstile y respuesta de Resend simulados; no se guarda ni se envía ningún correo.</p>
    </form>
  );
}
