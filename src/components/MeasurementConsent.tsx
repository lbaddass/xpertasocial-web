"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { readConsent, saveConsent, type MeasurementConsent as Preferences } from "@/lib/marketing-consent";

export function openMeasurementSettings() {
  window.dispatchEvent(new Event("xs-open-measurement-settings"));
}

export function MeasurementSettingsButton() {
  return <button type="button" className="inline-flex min-h-11 items-center text-left text-base text-white/70 underline underline-offset-4 hover:text-white" onClick={openMeasurementSettings}>Preferencias de medición</button>;
}

export function MeasurementConsent({ inline = false }: { inline?: boolean }) {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>({ analytics: false, marketing: false });
  useEffect(() => {
    const hasChoice = document.cookie.split("; ").some((part) => part.startsWith("xs_measurement_consent="));
    if (!hasChoice) queueMicrotask(() => setVisible(true));
    const open = () => { setPreferences(readConsent()); setVisible(true); };
    window.addEventListener("xs-open-measurement-settings", open);
    return () => window.removeEventListener("xs-open-measurement-settings", open);
  }, []);

  const save = (value: Preferences) => { saveConsent(value); setVisible(false); };
  if (!visible || (pathname === "/diagnostico" && !inline) || (pathname !== "/diagnostico" && inline)) return null;
  if (!inline) {
    return (
      <section aria-label="Preferencias de medición" className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[70] mx-auto max-w-xl rounded-2xl border border-white/20 bg-[#111519] p-5 text-white shadow-2xl sm:inset-x-6">
        <h2 className="text-lg font-semibold">Tu privacidad y la medición</h2>
        <p className="mt-1 text-sm leading-relaxed text-white/75">Puedes permitir estadísticas y medición de campañas. Tu elección no afecta el acceso al sitio.</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {([["analytics", "Estadísticas"], ["marketing", "Publicidad"]] as const).map(([key, label]) => (
            <label key={key} className="flex min-h-10 items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-cyan-400" checked={preferences[key]} onChange={(e) => setPreferences({ ...preferences, [key]: e.target.checked })} />{label}
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="min-h-11 rounded-lg bg-cyan-400 px-4 font-semibold text-black" onClick={() => save({ analytics: true, marketing: true })}>Aceptar todo</button>
          <button type="button" className="min-h-11 rounded-lg border border-white/30 px-4" onClick={() => save({ analytics: false, marketing: false })}>Rechazar</button>
          <button type="button" className="min-h-11 rounded-lg border border-white/30 px-4" onClick={() => save(preferences)}>Guardar selección</button>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Preferencias de medición" className={inline ? "mx-auto max-w-content px-5 pt-3 sm:px-6 lg:px-8 xl:px-12" : "fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[70] mx-auto max-w-xl sm:inset-x-6"}>
      <div className="rounded-xl border border-white/20 bg-[#111519] p-3 text-white shadow-xl sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 text-sm leading-5 text-white/80">Medición opcional para estadísticas y campañas. Tu elección no cambia el acceso al sitio.</p>
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
            <button type="button" className="min-h-11 rounded-lg border border-white/35 bg-white/5 px-4 text-sm font-semibold text-white hover:bg-white/10" onClick={() => save({ analytics: true, marketing: true })}>Aceptar</button>
            <button type="button" className="min-h-11 rounded-lg border border-white/35 bg-white/5 px-4 text-sm font-semibold text-white hover:bg-white/10" onClick={() => save({ analytics: false, marketing: false })}>Rechazar</button>
          </div>
        </div>
        <details className="mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-white/70 underline underline-offset-4">Personalizar</summary>
          <div className="flex flex-wrap gap-x-5 gap-y-1 pb-1 text-sm">
            {([["analytics", "Estadísticas"], ["marketing", "Publicidad"]] as const).map(([key, label]) => (
              <label key={key} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="h-4 w-4 accent-[#c6ff00]" checked={preferences[key]} onChange={(e) => setPreferences({ ...preferences, [key]: e.target.checked })} />{label}
              </label>
            ))}
            <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => save(preferences)}>Guardar selección</button>
          </div>
        </details>
      </div>
    </section>
  );
}
