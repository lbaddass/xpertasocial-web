import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { DiagnosticoForm, type CampaignVariant } from "@/components/contact/DiagnosticoForm";
import { MeasurementConsent } from "@/components/MeasurementConsent";
import { WhatsAppLink } from "@/components/site/ContactLinks";
import { Container } from "@/components/site/ui";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Solicita tu diagnóstico",
  description: "Cuéntanos qué necesitas y te recomendamos por dónde empezar. Respondemos en 1 día hábil.",
  alternates: { canonical: "/diagnostico" },
};

type PageProps = { searchParams: Promise<{ servicio?: string | string[]; plan?: string | string[] }> };

const variants = {
  web: {
    title: "Tu página web, lista para recibir cotizaciones",
    subtitle: "Landing pages, sitios y tiendas para empresas en México. Desde $2,000 MXN + IVA.",
    cta: "Solicitar mi cotización",
    trust: ["Dominio y cuentas a tu nombre", "Precio y alcance por escrito", "30 días de garantía sobre defectos"],
  },
  seo: {
    title: "Haz que tus clientes te encuentren en Google y en la IA",
    subtitle: "Auditoría SEO técnica desde $1,500 MXN + IVA. Gestión mensual desde $4,000 MXN + IVA.",
    cta: "Solicitar mi diagnóstico SEO",
    trust: ["Cuentas a tu nombre", "Alcance por escrito", "Respuesta en 1 día hábil"],
  },
  general: {
    title: "Web, publicidad y medición conectadas para vender más",
    subtitle: "Cuéntanos tu caso y te recomendamos por dónde empezar. Llamada de 30 minutos sin costo.",
    cta: "Solicitar mi diagnóstico",
    trust: [] as string[],
  },
} satisfies Record<CampaignVariant, { title: string; subtitle: string; cta: string; trust: string[] }>;

export default async function DiagnosticoPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const requestedService = Array.isArray(params.servicio) ? params.servicio[0] : params.servicio;
  const requestedPlan = Array.isArray(params.plan) ? params.plan[0] : params.plan;
  const variant: CampaignVariant = requestedService === "web" || requestedService === "seo" ? requestedService : "general";
  const content = variants[variant];
  const defaultServicio = variant === "seo" ? "seo" : variant === "web" ? "web" : "";
  const plan = requestedPlan?.slice(0, 80) ?? "";

  return (
    <>
      <MeasurementConsent inline />
      <section aria-labelledby="diag-titulo" className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[32rem] bg-[radial-gradient(ellipse_at_75%_10%,rgba(0,220,238,0.11),transparent_48%)]" />
        <Container className="relative grid gap-8 py-7 sm:py-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-12 lg:py-14">
          <div className="max-w-2xl">
            <h1 id="diag-titulo" className="max-w-[18ch] text-[clamp(2rem,8.1vw,3.7rem)] font-bold leading-[1.04] tracking-[-0.045em] text-white">
              {content.title}
            </h1>
            <p className="mt-3 max-w-[58ch] text-base leading-6 text-white/75 sm:mt-4 sm:text-lg sm:leading-7">
              {content.subtitle}
            </p>
            {content.trust.length > 0 ? (
              <ul className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
                {content.trust.map((item) => (
                  <li key={item} className="flex min-h-6 items-center gap-2 text-base text-white/80">
                    <Check aria-hidden="true" size={16} className="shrink-0 text-[#c6ff00]" />{item}
                  </li>
                ))}
              </ul>
            ) : null}
            <Link href="#formulario" className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c6ff00] px-5 text-base font-semibold text-black transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c6ff00] sm:w-auto">
              {content.cta}<ArrowRight aria-hidden="true" size={18} />
            </Link>
          </div>

          <div id="formulario" className="scroll-mt-20 sm:scroll-mt-24">
            <h2 className="sr-only">Formulario de diagnóstico</h2>
            <DiagnosticoForm variant={variant} defaultServicio={defaultServicio} plan={plan} ctaLabel={content.cta} />
          </div>
        </Container>
      </section>

      <section aria-labelledby="web-incluye" className="border-t border-white/10 bg-black/20">
        <Container className="grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-3">
          {variant === "web" ? (
            <>
              <div><h2 id="web-incluye" className="text-base font-semibold text-white">Qué incluye</h2><p className="mt-2 text-base leading-6 text-white/75">Diseño y desarrollo según el alcance acordado, adaptable a móvil y escritorio, con formularios para recibir solicitudes.</p></div>
              <div><h2 className="text-base font-semibold text-white">Qué no incluye</h2><p className="mt-2 text-base leading-6 text-white/75">Dominio, hosting, licencias, fotografía e inversión publicitaria.</p></div>
              <div><h2 className="text-base font-semibold text-white">Forma de trabajo</h2><p className="mt-2 text-base leading-6 text-white/75">50 % de anticipo y 50 % a la entrega. Incluye 2 rondas de ajustes. El sitio corporativo se estima en 8 a 12 días hábiles desde que recibimos todos tus materiales. $7,500 MXN corresponde al sitio corporativo.</p></div>
            </>
          ) : variant === "seo" ? (
            <div className="sm:col-span-2 lg:col-span-3"><h2 id="web-incluye" className="text-base font-semibold text-white">Auditoría y gestión con alcance claro</h2><p className="mt-2 max-w-3xl text-base leading-6 text-white/75">La auditoría prioriza hallazgos técnicos y oportunidades de mejora. La gestión se define por escrito según tu sitio y objetivos; no prometemos posiciones ni resultados específicos.</p></div>
          ) : (
            <div className="sm:col-span-2 lg:col-span-3"><h2 id="web-incluye" className="text-base font-semibold text-white">Te orientamos antes de proponer</h2><p className="mt-2 max-w-3xl text-base leading-6 text-white/75">Revisamos tu objetivo, operación y punto de partida para recomendarte un siguiente paso con alcance claro.</p></div>
          )}
          <p className="text-base text-white/75 sm:col-span-2 lg:col-span-3">¿Prefieres escribirnos? <WhatsAppLink placement="diagnostico_form" className="min-h-11 inline-flex items-center font-medium text-[#c6ff00] underline underline-offset-4">Habla con nosotros por WhatsApp</WhatsAppLink> · <a className="underline underline-offset-4" href={`mailto:${site.email}`}>{site.email}</a></p>
        </Container>
      </section>
    </>
  );
}
