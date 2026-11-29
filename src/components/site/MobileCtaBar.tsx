"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { WhatsAppLink } from "./ContactLinks";

/** Barra fija de conversión en móvil: WhatsApp + cotizar siempre a un toque. */
export function MobileCtaBar() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("hero-ctas");
    const finalCta = document.getElementById("cta-final");
    const footer = document.querySelector("footer");
    let heroVisible = false;
    let finalVisible = false;
    let footerVisible = false;
    let menuOpen = false;
    const update = () => setVisible(window.innerWidth < 1024 && !heroVisible && !finalVisible && !footerVisible && !menuOpen);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) heroVisible = entry.isIntersecting;
        if (entry.target === finalCta) finalVisible = entry.isIntersecting;
        if (entry.target === footer) footerVisible = entry.isIntersecting;
      }
      update();
    }, { threshold: 0.05 });
    if (hero) observer.observe(hero);
    if (finalCta) observer.observe(finalCta);
    if (footer) observer.observe(footer);
    const onOpen = () => { menuOpen = true; update(); };
    const onClose = () => { menuOpen = false; update(); };
    const onResize = () => update();
    window.addEventListener("xsw:menu-open", onOpen);
    window.addEventListener("xsw:menu-closed", onClose);
    window.addEventListener("resize", onResize);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("xsw:menu-open", onOpen);
      window.removeEventListener("xsw:menu-closed", onClose);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return (
    <div aria-label="Acciones de contacto" className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-void/95 px-3 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-xl transition-[opacity,transform] duration-200 motion-reduce:transition-none min-[1024px]:hidden ${visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"}`}>
      <div className="mx-auto grid max-w-content grid-cols-2 gap-2">
        <WhatsAppLink
          placement="mobile_bar"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-neonLime/50 bg-neonLime/10 font-semibold text-neonLime"
        >
          <MessageCircle aria-hidden="true" size={18} />
          WhatsApp
        </WhatsAppLink>
        <Link href="/diagnostico" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-neonBlue px-2 text-center text-sm font-semibold text-black">
          Agendar diagnóstico<ArrowRight aria-hidden="true" size={15} />
        </Link>
      </div>
    </div>
  );
}

/** Botón flotante de WhatsApp en escritorio. */
export function FloatingWhatsApp() {
  return (
    <WhatsAppLink
      placement="floating"
      className="fixed bottom-6 right-6 z-40 hidden h-14 items-center gap-2 rounded-full border border-neonLime/40 bg-void/90 pl-4 pr-5 font-semibold text-neonLime shadow-[0_0_30px_-8px_rgba(200,255,0,0.5)] backdrop-blur transition hover:bg-neonLime hover:text-black md:inline-flex"
    >
      <MessageCircle aria-hidden="true" size={20} />
      <span>¿Hablamos?</span>
    </WhatsAppLink>
  );
}
