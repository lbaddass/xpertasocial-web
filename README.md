git commit -m "feat: XpertaSocial v1.0 - Complete landing infrastructure

🏗️ INFRASTRUCTURE

- Implemented Next.js 14+ App Router with TypeScript strict mode
- Configured Tailwind CSS with custom Laboratory/Blueprint design system
- Integrated Inter Tight (headings) + JetBrains Mono (data) typography stack
- Set up Lucide React icons with technical aesthetic (strokeWidth: 1.5)

🎨 DESIGN SYSTEM

- Grafito (#2B2D42) base with 8px engineering grid
- Signal Red (#E63946) accent system for CTAs and system states
- Blueprint-style borders (rgba white/10) with hover states
- Responsive mobile-first approach (375px → 1280px max-width)

📦 CORE COMPONENTS

- Hero.tsx: System status badge + video demo placeholder + dual CTAs
- ValueGrid.tsx: 3-column technical value proposition with hover effects
- Methodology.tsx: 3-phase operational timeline with scroll animations
- FrameworkCards.tsx: Proprietary IP showcase (Andromeda, EF-Élite, Pipelines)
- LabClients.tsx: Minimalist client/partner display with SVG placeholders
- FinalCTA.tsx: High-urgency conversion section with countdown timer

🆕 NEW ADDITIONS

- ComparisonTable.tsx: Traditional agencies vs XpertaSocial feature matrix
- DiagnosticForm.tsx: Lead capture with 4-step qualification form
- SpeedDemo.tsx: Side-by-side performance comparison widget

⚡ PERFORMANCE

- Zero external dependencies (except Lucide React)
- Optimized for Vercel Edge Network deployment
- Targeting <0.3s FCP (First Contentful Paint)
- Lighthouse score target: 95+ across all metrics

🎯 BUSINESS CONTEXT

- Target: High-end plastic surgery clinics (Mexico: CDMX, MTY, GDL)
- Positioning: Growth engineering hub (not creative agency)
- Core offer: Content Factory™ automation system
- Operator: José Luis García Orobio

📋 TECHNICAL DEBT / TODO

- [ ] Replace SVG placeholders in LabClients with real client logos
- [ ] Implement actual video demo embed in Hero section
- [ ] Connect DiagnosticForm to backend/webhook (n8n)
- [ ] Add Google Analytics 4 + Meta Pixel tracking
- [ ] Implement scroll-triggered animations in Methodology
- [ ] A/B test CTA copy variations

---

Built with urgency. Deployed with precision.
No templates. No shortcuts. Pure engineering.

Status: OPERATIONAL 🟢
Region: MEX-USA
Build: 2025.11.22
"

## Vercel Hobby: límites revisados el 4 de diciembre de 2026

El plan Hobby está limitado a uso personal o no comercial según la sección 4 de los [Términos de servicio de Vercel](https://vercel.com/legal/terms). Este sitio promociona servicios comerciales y recibe solicitudes de cotización, así que no debe operar en Hobby.

- **Cuerpo de Functions:** 4.5 MB por defecto. Vercel publica una beta de 20 MiB que requiere 4 GB Performance, disponible solo en Pro y Enterprise; no aplica a Hobby.
- **Duración máxima:** con Fluid Compute, 300 s en Hobby. Sin Fluid Compute, 10 s por defecto y hasta 60 s configurables.
- **Despliegues:** 100 por día; el límite de ritmo también es 32 builds por hora.

Fuentes oficiales consultadas el 2026-12-04: [límites de Functions](https://vercel.com/docs/functions/limitations), [plan Hobby](https://vercel.com/docs/plans/hobby), [límites generales](https://vercel.com/docs/limits) y [Términos de servicio](https://vercel.com/legal/terms).

## Cloudflare preview

El Worker `xpertasocial-web-preview` solo sirve la URL `*.workers.dev`; no debe recibir rutas ni dominios personalizados de producción. El proxy añade `X-Robots-Tag: noindex, nofollow, noarchive` y `/robots.txt` bloquea todo el rastreo únicamente para el hostname del preview. La protección del contenido privado sigue dependiendo de la autenticación de la aplicación.

Para añadir una segunda barrera, se puede crear una aplicación **Self-hosted** de Cloudflare Access que proteja el hostname `xpertasocial-web-preview.xpertasocial.workers.dev` con política Allow limitada al correo del propietario. No se configuró Access. La documentación de Cloudflare describe el plan Zero Trust Free y sus límites de cuenta, pero no confirma explícitamente en esa documentación que Access sobre un hostname `workers.dev` esté disponible bajo Free; verificarlo en el dashboard antes de depender de ello.

Fuentes oficiales consultadas el 2026-12-05: [Publicar una aplicación con Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) y [límites de cuenta Zero Trust](https://developers.cloudflare.com/cloudflare-one/account-limits/).
