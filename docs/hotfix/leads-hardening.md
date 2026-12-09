# Hotfix preparado: endurecimiento de leads

Rama `hotfix/leads-hardening`, basada en `origin/main`. Este cambio permanece sin merge ni push.

## Habilitación

- `LEADS_REQUIRE_TURNSTILE=false` mantiene el comportamiento actual por defecto.
- Para volverlo obligatorio, configurar `LEADS_REQUIRE_TURNSTILE=true`, `TURNSTILE_SECRET_KEY` y `NEXT_PUBLIC_TURNSTILE_SITE_KEY` en cada entorno. El servidor rechaza formularios sin token válido; si falta la clave secreta devuelve un error de servicio en vez de aceptar el lead.
- El widget se muestra cuando existe `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; la verificación del servidor sigue siendo la autoridad.
- En modo estricto también se requiere el rate limit de Upstash. Si faltan credenciales o la consulta falla, `/diagnostico` y `/api/leads` no aceptan el contacto. En modo predeterminado, la falta o caída del limitador conserva el comportamiento abierto previo.
- Límite: cinco envíos por IP cada diez minutos según el prefijo `xs-lead` del limitador.

Antes de activarlo, cargar ambas claves Turnstile y las variables de Upstash en Production, Preview y Development. No hay credenciales incluidas en el repositorio.

## Redirecciones antiguas (estado de `origin/main`)

| Ruta antigua | Código actual | Destino actual |
| --- | ---: | --- |
| `/piso-1-infraestructura` | 308 | `/diseno-paginas-web` |
| `/piso-2-contenido-ia` | 307 | `/#seo-geo-aeo` |
| `/piso-3-sistemas` | 307 | `/#sistemas` |
| `/catalogo-ia` | 307 | `/#soluciones` |
| `/perfil-corporativo` | 307 | `/` |
| `/perfil/sobre-mi` | 307 | `/` |
| `/perfil` | 307 | `/` |
| `/jluisgarciaor` | 307 | `/` |
| `/facebook-ads` | 410 | página de recurso retirado |
| `/identity-lab` | 410 | página de recurso retirado |
| `/demo` | 410 | página de recurso retirado |
| `/design-system` | 410 | página de recurso retirado |

No se cambió ningún código de redirección. Los 307 se mantienen hasta confirmar qué rutas son permanentes; después se puede preparar un commit aparte que cambie solo las rutas confirmadas a 308. Las cuatro rutas 410 no tienen destino de redirección.
