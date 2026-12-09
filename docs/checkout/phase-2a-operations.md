# Diseño operativo de pedidos — borrador Fase 2A

Este documento es diseño, no aprovisiona servicios. No crear la base D1 ni aplicar el SQL hasta aprobar la Fase 2B.

## D1

El esquema preliminar está en [`d1-schema-draft.sql`](./d1-schema-draft.sql). `orders.token_hash`, `orders.code` y `orders.reference` tienen índices únicos. `order_events` y `audit_log` son append-only. Los importes se guardan como enteros en centavos; una cantidad de cotización desconocida permanece `NULL`. `billing_schedule` refleja exclusivamente los cargos que produce `src/lib/checkout/pricing.ts`; `payments` registra pagos efectivamente reportados y no genera cuotas.

`idempotency_keys` guarda el hash SHA-256 del cuerpo normalizado y una respuesta DTO que no contiene el token. `replay_nonces` usa `INSERT ... ON CONFLICT` con vencimiento; KV no se usa porque no ofrece la consistencia necesaria para deduplicar.

## Vencimientos

OpenNext no expone `scheduled()` al Route Handler. La opción propuesta para 2B es un Worker envolvente/separado con un cron `*/15 * * * *`, que consulte `listDue(now, 16)` y procese cada fila con transiciones condicionales. El máximo inicial de 16 pedidos por ejecución permite una consulta y hasta dos sentencias D1 por pedido en un solo `batch` (33 sentencias), por debajo del límite de 50 por invocación documentado para D1. A ese ritmo, la capacidad teórica es 64 vencimientos por hora, con retraso normal menor de 15 minutos. Es una estimación basada en la forma de la consulta, no una medición de CPU; hay que medir con datos sintéticos en preview antes de habilitar el cron. En backlog, se procesa la siguiente página en ejecuciones posteriores; no se recorre toda la tabla en una sola ejecución.

## Operación de pedidos

| Opción | Esfuerzo aproximado | Operación | Riesgo / límite |
|---|---:|---|---|
| D1 Studio + Wrangler CLI | Bajo, 2–4 horas para runbook y roles | Consultas de diagnóstico y transiciones manuales siguiendo SQL revisado; cada intervención agrega evento/auditoría. | Fácil cometer un error manual; requiere limitar acceso al panel Cloudflare y guardar comandos revisables. Recomendado al inicio con poco volumen. |
| Panel mínimo en `/admin` | Medio-alto, 3–5 días | Lista, búsqueda, cambio de estado con confirmación, eventos append-only y enlaces de comprobante firmados por 5 minutos. | Necesita permisos, CSRF/origin, auditoría, paginación, filtros y pruebas de abuso; no se incluye en 2A. |

## Proveedores y costo

En 2A se usa almacenamiento en memoria solo en modo no productivo explícito, `APP_ENV` definido y `ORDERS_STORE=memory`. En producción, si falta un almacén persistente, las rutas regresan 503 genérico. El flujo guarda el pedido antes de despachar correo: el proveedor `log` es el predeterminado; `RESEND_EMAIL_ENABLED=true` opta explícitamente al adaptador REST de Resend. `email_queued` se registra antes del envío y un error genera `email_failed` sin revertir el pedido. Los correos no contienen datos bancarios.

El presupuesto configurable predeterminado es `DAILY_ORDER_EMAIL_BUDGET=80` y `DAILY_LEAD_EMAIL_BUDGET=20`. `EmailBudgetCounter` es una interfaz y la implementación actual en memoria sirve solo como prototipo; no es un límite confiable entre isolates ni se restablece con durabilidad. La cuota de leads está definida pero aún no se consume desde el flujo de contacto.

`src/lib/orders/hmac.ts` permanece como helper independiente probado y no está conectado a ninguna ruta. El endpoint interno firmado solo se evaluaría si se elige el plan alterno con Apps Script, que requeriría una verificación autenticada en ese origen. No hay endpoint administrativo de cotizaciones: `createOrderWorkflow` implementa acciones de dominio para enviar cotización, marcar pago/entrega y avanzar hitos; HTTP, autenticación y UI quedan pendientes de la decisión de arquitectura. Tampoco se aprovisionan D1/R2 ni tareas programadas.
