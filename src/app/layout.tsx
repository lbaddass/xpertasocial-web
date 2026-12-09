import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import Script from "next/script";
import { ThemeProvider } from "./ThemeProvider";
import AuthProvider from "./AuthProvider";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import { Analytics } from "@vercel/analytics/next";
import { AttributionCapture } from "@/components/contact/AttributionCapture";
import { getMetaPixelId } from "@/lib/meta-pixel";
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
  const metaPixelId = getMetaPixelId();
  return (
    <html
      lang="es-MX"
      className={`${grotesk.variable} ${plexMono.variable} scroll-smooth`}
      suppressHydrationWarning
    >
      <head>
        <Script id="meta-pixel" strategy="beforeInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixelId}');`}
        </Script>
        {/* Google Tag Manager */}
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-5PCNSH54');`}
        </Script>
        <Script id="ga-src" strategy="afterInteractive" async src="https://www.googletagmanager.com/gtag/js?id=G-Y4VM4XNER6"></Script>
        <Script id="ga-inline" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-Y4VM4XNER6');
          `}
        </Script>
      </head>
      <body className="antialiased min-h-dvh flex flex-col bg-bg-primary text-text-primary">
        <noscript>
          <img
            height="1"
            width="1"
            alt=""
            style={{ display: "none" }}
            src={`https://www.facebook.com/tr?id=${metaPixelId}&ev=PageView&noscript=1`}
          />
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-5PCNSH54"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          ></iframe>
        </noscript>
        <ThemeProvider>
          <AuthProvider>
            <GoogleAnalytics />
            {children}
          </AuthProvider>
        </ThemeProvider>
        <AttributionCapture />
        {process.env.VERCEL === "1" ? <Analytics /> : null}
      </body>
    </html>
  );
}
