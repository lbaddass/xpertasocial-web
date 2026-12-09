import type { Metadata } from "next";
import { StaticLeadForm } from "./static-lead-form";

export const metadata: Metadata = {
  title: "Solicita un diagnóstico",
  description: "Cuéntanos qué necesitas y te contactamos en un día hábil.",
  alternates: { canonical: "/diagnostico" },
};

export default function StaticDiagnosticoPage() {
  return (
    <section className="relative overflow-hidden" aria-labelledby="diag-titulo">
      <div className="mx-auto grid max-w-content gap-10 px-5 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.5fr] lg:px-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[.2em] text-neonBlue">Diagnóstico</p>
          <h1 id="diag-titulo" className="mt-5 text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
            Empecemos por <span className="text-neonBlue">revisar lo que ya tienes.</span>
          </h1>
          <p className="mt-5 text-lg font-light leading-relaxed text-white/75">
            Esta versión estática envía el formulario por fetch al Worker de prueba. La cotización real sigue desactivada.
          </p>
        </div>
        <div id="formulario" className="scroll-mt-24">
          <h2 className="sr-only">Formulario estático de prueba</h2>
          <StaticLeadForm />
        </div>
      </div>
    </section>
  );
}
