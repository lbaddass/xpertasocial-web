import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "./ThemeProvider";
import AuthProvider from "./AuthProvider";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import { MeasurementConsent } from "@/components/MeasurementConsent";
import { site } from "@/config/site";
import "./globals.css";

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site?.url || process.env.NEXT_PUBLIC_SITE_URL || "https://xpertasocial.com"),
  title: {
    default: "XpertaSocial | Publicidad, sitios web y posicionamiento conectados",
    template: "%s | XpertaSocial",
  },
  description:
    "Amazon Ads, Google Ads, sitios web, tiendas en línea y SEO, GEO y AEO integrados en un solo sistema de ventas medible. Ciudad de México.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", userScalable: true };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-MX"
      className={`${grotesk.variable} ${plexMono.variable} scroll-smooth`}
      suppressHydrationWarning
    >
      <body className="antialiased min-h-dvh flex flex-col bg-bg-primary text-text-primary">
        <ThemeProvider>
          <AuthProvider>
            <GoogleAnalytics />
            {children}
          </AuthProvider>
        </ThemeProvider>
        <MeasurementConsent />
      </body>
    </html>
  );
}
