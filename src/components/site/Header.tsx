"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, MessageCircle, Moon, Sun, X } from "lucide-react";
import { useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { WhatsAppLink } from "./ContactLinks";
import { Wordmark } from "./Wordmark";

const nav = [
  { href: "/#servicios", label: "Servicios" },
  { href: "/amazon-ads", label: "Amazon Ads" },
  { href: "/google-ads", label: "Google Ads" },
  { href: "/diseno-paginas-web", label: "Sitios web" },
  { href: "/seo-geo-aeo", label: "SEO, GEO y AEO" },
  { href: "/sistemas", label: "Sistemas integrados" },
  { href: "/como-trabajamos", label: "Cómo trabajamos" },
  { href: "/#preguntas", label: "Preguntas frecuentes" },
  { href: "/aviso-de-privacidad", label: "Aviso de privacidad" },
];

export function Header() {
  const pathname = usePathname();
  const minimal = pathname === "/diagnostico";
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { theme, setTheme } = useTheme();
  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");
  const close = () => {
    setOpen(false);
    window.dispatchEvent(new Event("xsw:menu-closed"));
  };

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new Event("xsw:menu-open"));
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        triggerRef.current?.focus();
      }
      if (event.key === "Tab") {
        const items = document.querySelectorAll<HTMLElement>("[data-mobile-menu] a, [data-mobile-menu] button");
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = oldOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.dispatchEvent(new Event("xsw:menu-closed"));
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-void/95 backdrop-blur-xl">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-neonBlue focus:px-3 focus:py-2 focus:text-black">Saltar al contenido</a>
      <div className="relative mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-5 sm:px-6 lg:h-[72px] lg:px-8 xl:px-12">
        <Link href="/" aria-label="XpertaSocial, ir al inicio" className="group rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue"><Wordmark /></Link>
        {!minimal ? <nav aria-label="Navegación principal" className="hidden lg:block">
          <ul className="flex items-center gap-6">
            {nav.slice(0, 5).map((item) => <li key={item.href}><Link href={item.href} className="font-mono text-xs uppercase tracking-wider text-white/75 transition hover:text-white">{item.label}</Link></li>)}
          </ul>
        </nav> : null}
        {!minimal ? <div className="flex items-center gap-3">
          <button type="button" onClick={toggleTheme} aria-label={theme === "light" ? "Cambiar a tema oscuro" : "Cambiar a tema claro"} className="hidden h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-panel text-white transition hover:border-neonBlue/40 hover:text-neonBlue lg:inline-flex">{theme === "light" ? <Moon aria-hidden="true" size={17} /> : <Sun aria-hidden="true" size={17} />}</button>
          <WhatsAppLink placement="header" className="hidden min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-white/85 transition hover:border-neonLime hover:text-neonLime lg:inline-flex"><MessageCircle aria-hidden="true" size={16} />WhatsApp</WhatsAppLink>
          <Link href="/diagnostico" className="hidden min-h-11 items-center gap-2 rounded-full bg-neonBlue px-4 text-sm font-semibold text-black transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neonBlue lg:inline-flex">Agendar diagnóstico<ArrowRight aria-hidden="true" size={15} /></Link>
          <button ref={triggerRef} type="button" aria-expanded={open} aria-controls="menu-movil" aria-label={open ? "Cerrar menú" : "Abrir menú"} onClick={() => setOpen((value) => !value)} className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neonBlue lg:hidden">{open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}</button>
        </div> : null}
      </div>
      {!minimal && open && <div id="menu-movil" data-mobile-menu role="dialog" aria-modal="true" aria-label="Menú" className="fixed inset-0 z-[60] flex h-[100dvh] flex-col bg-void px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] lg:hidden">
        <div className="flex h-12 shrink-0 items-center justify-between"><Link href="/" aria-label="XpertaSocial, inicio" onClick={close} className="group"><Wordmark /></Link><div className="flex items-center gap-2"><button type="button" onClick={toggleTheme} aria-label={theme === "light" ? "Cambiar a tema oscuro" : "Cambiar a tema claro"} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-white">{theme === "light" ? <Moon aria-hidden="true" size={17} /> : <Sun aria-hidden="true" size={17} />}</button><button type="button" onClick={() => { close(); triggerRef.current?.focus(); }} aria-label="Cerrar menú" className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-white"><X aria-hidden="true" size={20} /></button></div></div>
        <nav aria-label="Menú móvil" className="mt-5 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-white/50">Explora XpertaSocial</p>
          <ul className="divide-y divide-white/10">{nav.map((item) => <li key={item.href}><Link href={item.href} onClick={close} className="flex min-h-12 items-center justify-between gap-4 py-3 text-base font-medium text-white/90 transition hover:text-neonBlue"><span>{item.label}</span><ArrowRight aria-hidden="true" size={16} className="shrink-0 text-white/40" /></Link></li>)}</ul>
          <p className="mt-5 font-mono text-xs text-white/55">CDMX · México y LATAM · Respuesta en 1 día hábil</p>
        </nav>
        <div className="mt-4 grid shrink-0 gap-2 border-t border-white/10 pt-4">
          <Link href="/diagnostico" onClick={close} className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-neonBlue px-4 text-center font-semibold text-black">Agendar diagnóstico gratis<ArrowRight aria-hidden="true" size={17} /></Link>
          <WhatsAppLink placement="menu" className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-neonLime/50 text-neonLime"><MessageCircle aria-hidden="true" size={17} />WhatsApp</WhatsAppLink>
        </div>
      </div>}
    </header>
  );
}
