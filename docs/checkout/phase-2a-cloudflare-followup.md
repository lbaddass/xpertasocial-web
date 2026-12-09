# Cierre de diseño 2A para Cloudflare

Documento de diseño únicamente. No crea/aplica D1, no habilita el checkout y no incorpora todavía las rutas administrativas, el binding OpenNext ni un cron.

## 4.1 Borrador D1

El borrador completo está en [`d1-schema-draft.sql`](./d1-schema-draft.sql). Define `orders`, `order_items`, `order_events` (append-only), `billing_schedule`, `milestones`, `payments`, `proofs`, `idempotency_keys`, `replay_nonces` y `audit_log` (append-only). Los importes son enteros en centavos; los hashes de token, códigos XS y referencias de siete dígitos tienen índices únicos. No se debe aplicar hasta revisar y aprobar la Fase 2B.

Antes de usarlo, la implementación del adaptador D1 debe alinearse con el SQL: hoy serializa parte del pedido en `orders.payload`, pero el esquema también normaliza items, calendario, pruebas y eventos. Esa reconciliación es un prerrequisito de 2B, con migración y pruebas de round-trip.

## 4.2 Vencimientos y recordatorios

OpenNext genera un Worker `fetch`; el punto `scheduled()` corresponde al Worker envolvente o a un Worker separado, no a un Route Handler de Next. El despliegue futuro debe validar que la versión instalada de OpenNext permite agregar un wrapper alrededor de su worker generado.

Diseño inicial:

1. Cron cada 15 minutos (`*/15 * * * *`). Obtiene una sola página de pedidos vencidos mediante `listDue(now, 16)` y decide la transición con una escritura condicional sobre el estado previo.
2. Un lote procesa como máximo 16 pedidos. Por pedido puede registrar transición/evento y un aviso pendiente. El tamaño se mantiene bajo y se pagina en ejecuciones siguientes; no se recorre toda la tabla ni se hace un `SELECT` por cada fila.
3. El aviso se identifica de forma determinista por pedido, tipo y ventana de vencimiento para no enviar duplicados. La inserción del evento/aviso debe ser idempotente; el envío por Resend se hace después de confirmar la escritura y los fallos quedan en una cola/outbox para reintento.
4. El cron solo caduca cotizaciones y pagos según fechas explícitas. Los recordatorios se programan en reglas acordadas por negocio; no se inventan fechas ni se mandan correos si no hay destinatario válido.

Estimación: **1–2 días** para un Worker wrapper y un job básico con pruebas locales; **2–3 días** si incluye outbox duradera, reintentos, observabilidad y pruebas remotas sintéticas. Cada 15 minutos implica hasta cuatro ejecuciones por hora; con lotes de 16, la capacidad teórica inicial es 64 filas/hora, sujeta a CPU/D1 y a límites reales. No es una medición ni un compromiso de SLA.

## 4.3 Operación de cotizaciones y pedidos

### Acción protegida

La acción `POST /api/admin/orders/[code]/quote` debe llamar a `requireAdmin()` existente; validar método, sesión, Origin y schema; cargar el pedido por código; y aceptar únicamente el estado `solicitud`. La entrada debe incluir:

- moneda y `monto_final` en centavos;
- alcance escrito y entregables;
- fecha o plazo de entrega;
- porcentaje de anticipo (0–100) y regla explícita de saldo;
- vencimiento de la cotización y destinatario ya asociado al pedido.

El cambio de estado, los campos de cotización y el evento append-only deben guardarse de manera atómica. La respuesta al cliente y el correo se generan después del commit. Un error de Resend no revierte la cotización: se registra `email_failed`/un aviso pendiente y se puede reintentar sin duplicar la acción. La aceptación del cliente transiciona a `esperando_pago` usando la cotización persistida; el DTO expone monto, alcance, plazo y anticipo de esa cotización. No se alteran los precios públicos ni el catálogo.

Los siguientes controles administrativos también son acciones auditadas y condicionales al estado: registrar pago verificado; marcar entregable como enviado; avanzar/reabrir un hito permitido; y cancelar con motivo. Cada acción exige confirmación en UI y escribe actor, pedido, estado anterior/nuevo y datos mínimos en `order_events`/`audit_log`.

### Elección operativa

| Opción | Esfuerzo | Evaluación |
|---|---:|---|
| D1 Studio + `wrangler d1 execute` con SQL manual | Bajo para una prueba aislada; alto riesgo operativo | Útil para diagnóstico durante 2B. No cubre de forma segura cotizaciones diarias: requiere editar JSON/columnas a mano, crear evento, validar transiciones, calcular anticipo y disparar correo sin transacción ni UX. No recomendada como operación de 28 SKUs cotizables. |
| Panel mínimo `/admin` | Medio, estimación 3–5 días más pruebas | Recomendado como mínimo operativo para las 28 SKUs `quote`: lista/búsqueda, formulario de cotización con alcance/plazo/moneda/monto/anticipo, previsualización, enviar/reintentar correo, y acciones de pago/entrega/hitos con auditoría. Reutiliza `requireAdmin()` y nunca permite editar precio del catálogo. |

El catálogo sigue siendo la fuente de clasificación. El formulario administrativo solicita términos específicos para cada pedido; los precios de cotización no se convierten en nuevos precios públicos.

## 4.4 Binding de Cloudflare en adapters

El dominio (`src/lib/orders/**`) se mantiene sin imports de Next/OpenNext/Cloudflare. En 2B, la capa adapter debe obtener el contexto por la API oficial de OpenNext (`getCloudflareContext`) y construir el `RuntimeEnv` con bindings y variables, dejando `process.env` solo como fallback de Node/local.

La implementación actual de `getRuntimeEnv()` es síncrona (`globalThis.env` + `process.env`), pero el acceso al contexto OpenNext puede requerir contexto async. Por eso la conexión futura debe definir un `getRuntimeEnv()` async en el borde del adapter y actualizar sus Route Handlers consumidores, o una función async separada `getRuntimeEnvAsync()`; no se debe ocultar un `await` en un acceso global. El test de frontera seguirá prohibiendo imports de plataforma dentro del dominio. El binding se llama `ORDERS_D1_DATABASE`, coincidiendo con `.env.example`.

Validación de 2B: pruebas del adapter con D1 local, `wrangler types`, migración sintética, concurrencia en unique keys, fallo sin binding y despliegue a preview aislado. Ninguno de esos pasos se ejecuta en este documento.
