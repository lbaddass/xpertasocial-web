# Spike: marketing estático + API de leads

Rama `spike/static-split`, derivada de `spike/cloudflare-preview` en `a220604`. Este prototipo no modifica el sitio de producción. El build estático exporta `/`, `/amazon-ads`, `/aviso-de-privacidad`, `/como-trabajamos`, `/diagnostico`, `/diseno-paginas-web`, `/google-ads`, `/seo-geo-aeo` y `/sistemas`.

## Validación local

- `next build --webpack`: correcto; las nueve rutas aparecen como `○` prerenderizadas. El directorio `out/` mide 4.9 MB incluyendo assets compartidos.
- El build compila `next/font` y produce los archivos de fuente dentro del export; las visitas no descargan fuentes desde Google.
- `tests/unit/static-split-api.test.ts`: cuatro pruebas pasan (health, recorrido completo simulado, honeypot y validación Zod).
- `/diagnostico` reemplaza la Server Action por `fetch` hacia `/api/leads`. Turnstile y Resend están simulados; no se guarda ni se envía información real.

## Límites de enrutamiento en assets

- Los assets coincidentes se sirven sin ejecutar código Worker cuando `run_worker_first` no está configurado. El Worker API va en otro servicio. Aún falta comprobarlo con 30 solicitudes por ruta y Workers Observability en el entorno de la cuenta correcta.
- `_redirects` soporta 301, 302, 303, 307 y 308. El export refleja los códigos actuales de `next.config.ts`. Las rutas antiguas con 307 siguen siendo temporales.
- `_redirects` **no admite 410**: Cloudflare limita las redirecciones a 301/302/303/307/308 y no admite reescrituras con otros estados. Las rutas retiradas (`/facebook-ads`, `/identity-lab`, `/demo`, `/design-system`) caerían en 404 con este Worker de solo assets. Para conservar 410 hace falta una regla de Worker que responda por esas rutas o una capa de enrutamiento distinta; esa ejecución adicional debe medirse.
- `_headers` permite servir cabeceras de seguridad y caché desde el directorio de assets. Reglas de redirección se aplican antes que reglas de `_headers`.
- Se configura una página de error 404 (`not_found_handling: 404-page`). Los 404 no necesitan ejecutar código con el Worker actual sin script.
- Un formulario con `use server`, cookies o datos dinámicos no funciona en el export: `/diagnostico` usa un formulario de cliente separado. Las Server Actions, proxy, cabeceras/redirects dinámicos, Route Handlers y middleware no se exportan como rutas estáticas.

## API y mediciones pendientes

`workers/leads-api` valida con Zod, atiende `/api/health` y `/api/leads`, omite bots por honeypot y valida Turnstile/Resend en modo simulado. El test de recorrido llama al Worker directamente con un adaptador `fetch` simulado y no mide CPU de Cloudflare.

No se hizo despliegue de esta rama: la sesión local de Wrangler identifica una cuenta distinta a XpertaSocial, y la conexión de Cloudflare del entorno no respondió durante este turno. Por eso no hay cifras de 30 peticiones/ruta, ni p50/p95/máximo del Worker en frío/caliente. No se deben interpretar los milisegundos del test local como CPU de Workers. Repetir esas mediciones en Cloudflare Builds o con Wrangler autenticado en la cuenta XpertaSocial antes de decidir.

## Admin: comparación preliminar

Recomendación para una sola persona administradora: Cloudflare Access con una política de identidad y MFA frente al hostname de admin; el plan gratuito actual cubre hasta 50 usuarios. La autenticación se verifica antes de la aplicación y elimina la sesión propia, el almacenamiento de credenciales y la derivación de contraseña por petición. No requiere crear endpoints de admin en este spike.

Alternativa: cookie de sesión firmada con HMAC-SHA-256 usando Web Crypto, clave aleatoria de alta entropía guardada como secret y expiración breve. La verificación requiere una operación de firma/verificación por petición; no usar PBKDF2 por petición. No se midió su CPU en Workers. Access es la recomendación provisional hasta medir una comparación desplegada.

## Fuentes consultadas

- Cloudflare Static Assets y routing: <https://developers.cloudflare.com/workers/static-assets/> (consultado 2026-12-08; última actualización indicada 2026-11-30).
- Límites de Static Assets: <https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/> (consultado 2026-12-08; última actualización indicada 2026-11-12).
- Redirects: <https://developers.cloudflare.com/workers/static-assets/redirects/> (consultado 2026-12-08; última actualización indicada 2026-08-25).
- Headers: <https://developers.cloudflare.com/workers/static-assets/headers/>.
- Next.js Static Exports: <https://nextjs.org/docs/app/guides/static-exports>.
- Cloudflare Access: <https://www.cloudflare.com/plans/zero-trust-services/> (plan gratuito para equipos de hasta 50 usuarios; consultado 2026-12-08).
- Worker CPU y límites: <https://developers.cloudflare.com/workers/platform/limits/> (consultado 2026-12-08; última actualización indicada 2026-11-25: 10 ms de CPU por invocación en Workers Free).
