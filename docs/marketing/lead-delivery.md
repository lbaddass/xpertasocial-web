# Entrega de leads: privacidad y configuración

## Confirmación antes de desplegar a Production

El dueño debe confirmar en la configuración de Environment Variables del proyecto Vercel que `TURNSTILE_SECRET_KEY` existe para el entorno **Production**. No hace falta compartir ni copiar el valor. El sitio puede compilar sin la variable, pero los envíos de producción fallarán cerrados hasta que esté configurada.

`TURNSTILE_TEST_MODE=true` solo habilita el bypass sin secreto en desarrollo local o en un deployment Preview. Se ignora en Production. No se configure para Production.

## Semántica de entrega

- `/api/leads` devuelve `delivered: true` solo cuando un destino durable o el correo de aviso interno confirmó la entrega.
- El honeypot responde de forma silenciosa con `delivered: false`; no incluye ID de lead ni genera eventos de conversión.
- El navegador dispara `generate_lead` y Meta `Lead` solo con una respuesta que confirme explícitamente `delivered: true` y un ID.
- `LEAD_DESTINATION=log` simula la entrega únicamente fuera de Production. Solo registra folio y destino; no conserva el lead. En Production nunca convierte un log en entrega confirmada.
- Si ningún destino confirma, el endpoint responde `503`; los valores del formulario permanecen y se ofrece WhatsApp.

## Logs y PII

Los logs nuevos de entrega contienen solo folio, destino y código de error. No incluyas payloads o respuestas completas de proveedores en logs futuros.

Antes de este cambio, los lugares que podían contener payload del lead eran:

1. Logs de funciones de Vercel para `/api/leads`, si todos los destinos fallaban (`[lead:UNDELIVERED]`).
2. Logs de desarrollo/preview cuando estaba activo el destino `log` (`[lead]`), que imprimía el objeto completo.
3. Logs de la Server Action de `/diagnostico`, cuando fallaban HubSpot y Resend (`SIN REGISTRAR`).

Revisa la retención y borrado en los logs de funciones de los deployments relevantes. HubSpot, Resend, webhooks y R2 pueden guardar datos por su función de entrega y tienen sus propias políticas y retención; revisa esos repositorios por separado. No se copió contenido de logs en este informe.
