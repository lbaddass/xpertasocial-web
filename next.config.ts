import type { NextConfig } from "next";

/**
 * Redirecciones del sitio anterior (mapa en docs/audit/initial-audit.md §7).
 * permanent: true → 308. /jluisgarciaor se conserva temporal como 307.
 * Las URLs sin equivalente responden 410 desde src/app/(gone)/*.
 */
const legacyRedirects = [
  { source: "/piso-1-infraestructura", destination: "/diseno-paginas-web", permanent: true },
  { source: "/piso-2-contenido-ia", destination: "/seo-geo-aeo", permanent: true },
  { source: "/piso-3-sistemas", destination: "/sistemas", permanent: true },
  { source: "/catalogo-ia", destination: "/#paquetes", permanent: true },
  { source: "/perfil-corporativo", destination: "/como-trabajamos", permanent: true },
  { source: "/perfil/sobre-mi", destination: "/como-trabajamos", permanent: true },
  { source: "/perfil", destination: "/como-trabajamos", permanent: true },
  { source: "/jluisgarciaor", destination: "/", permanent: false },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    turbopackUseSystemTlsCerts: true,
  },
  async redirects() {
    return legacyRedirects;
  },
};

export default nextConfig;
