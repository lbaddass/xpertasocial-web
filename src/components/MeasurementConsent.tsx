"use client";

import { useEffect, useState } from "react";
import { readConsent, saveConsent, type MeasurementConsent as Preferences } from "@/lib/marketing-consent";

export function openMeasurementSettings() {
  window.dispatchEvent(new Event("xs-open-measurement-settings"));
}

export function MeasurementSettingsButton() {
  return <button type="button" className="text-left text-sm text-white/65 underline underline-offset-4 hover:text-white" onClick={openMeasurementSettings}>Preferencias de medición</button>;
}

export function MeasurementConsent() {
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
  if (!visible) return null;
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
