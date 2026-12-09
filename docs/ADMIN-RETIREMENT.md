# Retiro del panel interno

Rama de trabajo: `chore/retire-admin` (base `origin/main`). No fusionar a `main` sin instrucción del dueño.

## Inventario y decisión

| Pieza retirada | Uso observado en el código | Variables/servicios | Decisión |
|---|---|---|---|
| `/admin`, `/admin/report/[id]`, `/login` | Panel de selección de agentes y visor de informes | NextAuth, manifiesto local y Cloudflare R2 | Se elimina del sitio público; las rutas responden 404 |
| `/api/auth/[...nextauth]`, `src/lib/auth.ts`, `src/app/AuthProvider.tsx`, middleware | Inicio de sesión con usuario y contraseña de entorno; matcher solo para `/admin` | `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `NEXTAUTH_SECRET` | Se elimina; no se reemplaza con una zona de operación sin decisión posterior |
| `/api/trigger-job`, `src/lib/gcp-auth.ts` | Lanza un Cloud Run Job | `GCP_SERVICE_ACCOUNT_KEY_BASE64`, `GCP_PROJECT_ID`, `GCP_REGION`; Google Cloud Run y Google Auth | Se elimina del sitio |
| `/api/check-report`, visor de reportes | Consulta el objeto de reporte y lo presenta | R2/S3 | Se elimina del admin; el SDK sigue porque el endpoint de leads utiliza R2 como destino opcional durable |
| `src/lib/manifest-parser.ts`, componentes dashboard/admin | Lee `config/manifest.yaml` y presenta agentes/reportes | `js-yaml`, `fs` | Se eliminan los consumidores. `config/manifest.yaml` y `docker/` se conservan por instrucción del dueño |

No existe `.env.example` versionado en `origin/main`. No hay evidencia en el repositorio de valores reales para las variables de NextAuth/GCP/R2. El código de GCP y R2 describe una ruta posible si sus secretos y recursos estaban configurados, pero no demuestra que funcionara en producción. Un informe de auditoría anterior registró `/admin` con HTTP 500 por configuración de NextAuth; no permite concluir qué ocurrió con otros servicios ni el estado actual. El R2 que aún queda en `src/lib/leads/deliver.ts` pertenece al flujo de leads, no al visor de reportes.

## Dependencias

Se retiran NextAuth, Google Cloud Run, Google Auth, Tremor y `js-yaml` (y su paquete de tipos). `react-day-picker` no era dependencia directa; desaparece como dependencia transitiva al retirar Tremor. `@aws-sdk/client-s3` se conserva porque `src/lib/leads/deliver.ts` lo importa de forma diferida para el destino R2 de leads; también debe coordinarse con el adaptador R2 de comprobantes de `feature/checkout`.

## Orden de integración con `feature/checkout`

Las ramas se mantienen independientes. Primero se revisa y fusiona `chore/retire-admin`; después se integra `feature/checkout` sobre el nuevo `main`, resolviendo `package.json`/lockfile, `src/app/layout.tsx`, pruebas E2E y cualquier adaptador R2. Si se invierte el orden, hay que rebasar o recrear `chore/retire-admin` sobre el resultado de checkout. En ambos órdenes, conservar `@aws-sdk/client-s3` mientras leads o comprobantes dependan del adaptador.

## Operación futura de pedidos (diseño; no implementado)

| Opción | Esfuerzo | Operación y comprobantes | Evaluación |
|---|---:|---|---|
| Consola D1 + comandos Wrangler documentados | Bajo | El operador usa `wrangler d1 execute`/consultas y un comando controlado que emita URL firmada de R2 de corta duración. `sendQuote`, `markPaid`, `markDelivered` y `advanceMilestone` se ejecutan mediante un script local o un Worker privado, no editando filas a mano. | Útil para volumen bajo, pero varias órdenes por semana son propensas a errores manuales. |
| Script local `npm run orders:…` con token D1 acotado | Medio-bajo | CLI lista pedidos, solicita cambio de estado y muestra enlace firmado temporal del comprobante; ejecuta los cuatro comandos de dominio con validación y eventos. | **Recomendado como mínimo para cotizaciones con hasta 28 SKU**: un lote/cotización se revisa y cambia con una sola operación reproducible, sin exponer un admin web. El token debe limitarse a la base necesaria y no incluirse en el repo. |
| `/ops` detrás de Cloudflare Access y validación JWT en Worker | Medio-alto | Interfaz de operador; URLs firmadas de corta duración; mismas operaciones del dominio protegidas por JWT y auditoría. | Mejor ergonomía si crece el equipo/volumen, pero agrega UI, políticas y superficie operativa. |

La URL firmada de cada comprobante debe tener expiración breve y no guardarse en eventos ni en la base. Las cuatro acciones llaman al servicio de dominio y generan eventos; el navegador nunca modifica directamente el estado ni recibe credenciales de D1/R2.
