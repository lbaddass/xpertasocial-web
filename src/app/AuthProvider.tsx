"use client";

import { SessionProvider } from "next-auth/react";
import { usePathname } from "next/navigation";

export default function AuthProvider({
    children,
  }: {
    children: React.ReactNode;
  }) {
    const pathname = usePathname();
    const needsSession = pathname === "/login" || pathname === "/admin" || pathname?.startsWith("/admin/");
    return needsSession ? <SessionProvider>{children}</SessionProvider> : children;
}
