"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, MessageCircle, Phone, X } from "lucide-react";
import { pushDataLayer } from "@/lib/contact/datalayer";
import { whatsappUrl } from "@/lib/contact/whatsapp";

const PHONE = process.env.NEXT_PUBLIC_PHONE ?? "+525660213375";
const PHONE_DISPLAY = process.env.NEXT_PUBLIC_PHONE_DISPLAY ?? "56 6021 3375";

const options = [
  { key: "formulario", label: "Cotizar proyecto", desc: "Formulario · respuesta en 1 día hábil", href: "/diagnostico#formulario", icon: ClipboardList },
  { key: "whatsapp", label: "WhatsApp", desc: "Escríbenos ahora", href: whatsappUrl("Hola, vi su sitio y quiero cotizar un proyecto con XpertaSocial."), external: true, icon: MessageCircle },
  { key: "llamar", label: "Llamada", desc: PHONE_DISPLAY, href: `tel:${PHONE}`, icon: Phone },
];

export function FloatingContact() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  if (pathname === "/diagnostico") return null;

  const track = (channel: string) => {
    pushDataLayer({ event: "contact_click", channel, location: "floating" });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-50 flex flex-col items-end gap-3 sm:right-6">
      {open ? (
        <div id={panelId} className="mb-1 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-neonLime/30 bg-[#0a0d0c]/95 p-2 shadow-[0_12px_40px_rgba(0,0,0,0.55),0_0_22px_rgba(200,255,0,0.1)] backdrop-blur-xl">
          <p className="px-3 py-2 text-sm font-medium text-white">¿Cómo quieres contactarnos?</p>
          <ul className="space-y-1">
            {options.map((item) => {
              const Icon = item.icon;
              const content = (
                <>
                  <span className="mr-3 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neonLime/25 bg-neonLime/10 text-neonLime"><Icon aria-hidden="true" size={17} /></span>
                  <span className="min-w-0"><span className="block text-sm font-medium text-white">{item.label}</span><span className="mt-0.5 block text-xs text-white/60">{item.desc}</span></span>
                </>
              );
              const className = "flex min-h-12 items-center rounded-xl px-3 py-2 transition-colors hover:bg-neonLime/10 focus-visible:bg-neonLime/10 focus-visible:outline-none";
              return (
                <li key={item.key}>
                  {item.external ? <a href={item.href} target="_blank" rel="noopener noreferrer" className={className} onClick={() => track(item.key)}>{content}</a>
                    : item.href.startsWith("tel:") ? <a href={item.href} className={className} onClick={() => track(item.key)}>{content}</a>
                      : <Link href={item.href} data-marketing-tracked className={className} onClick={() => track(item.key)}>{content}</Link>}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <button ref={buttonRef} type="button" aria-label={open ? "Cerrar opciones de contacto" : "Abrir opciones de contacto"} aria-expanded={open} aria-controls={panelId} onClick={() => { if (!open) pushDataLayer({ event: "contact_menu_open" }); setOpen((value) => !value); }} className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-neonLime/60 bg-[#0a0d0c]/95 text-neonLime shadow-[0_4px_18px_rgba(0,0,0,0.45),0_0_16px_rgba(200,255,0,0.16)] transition-[transform,border-color,box-shadow] hover:scale-105 hover:border-neonLime hover:shadow-[0_0_22px_rgba(200,255,0,0.28)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neonLime">
        {open ? <X aria-hidden="true" size={22} /> : <MessageCircle aria-hidden="true" size={23} />}
      </button>
    </div>
  );
}
