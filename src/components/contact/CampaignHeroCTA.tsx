"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";

export function CampaignHeroCTA({ href, children }: { href: string; children: ReactNode }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const hideAfterConfirmedDelivery = () => setHidden(true);
    window.addEventListener("xs-diagnostic-lead-confirmed", hideAfterConfirmedDelivery);
    return () => window.removeEventListener("xs-diagnostic-lead-confirmed", hideAfterConfirmedDelivery);
  }, []);

  if (hidden) return null;

  return (
    <Link href={href} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c6ff00] px-5 text-base font-semibold text-black transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c6ff00] sm:w-auto">
      {children}
    </Link>
  );
}
