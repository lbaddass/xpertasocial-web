# Medición de campañas

La integración directa usa GA4 y Meta Pixel. Por defecto se activa solo en
`xpertasocial.com` y `www.xpertasocial.com`, después de que el visitante elija
estadísticas o publicidad. Las preferencias se pueden cambiar desde el pie de página.
No se cargan etiquetas en previews salvo que se habiliten expresamente.

## Configuración de despliegue

Los identificadores públicos predeterminados son GA4 `G-Y4VM4XNER6` y el píxel
`2810640812666271`. Se pueden sobrescribir con estas variables de compilación

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | ID de flujo web GA4 |
| `NEXT_PUBLIC_META_PIXEL_ID` | ID del píxel |
| `NEXT_PUBLIC_TRACKING_ENABLED` | `false` desactiva todo; `true` permite también otros hosts |
| `NEXT_PUBLIC_GOOGLE_ADS_ID` | ID de Google Ads, opcional, formato AW-… |
| `NEXT_PUBLIC_GOOGLE_ADS_LEAD_LABEL` | Etiqueta de conversión de solicitud, opcional |
| `META_PIXEL_ID` | ID del píxel para Conversions API, igual al del navegador |
| `META_CAPI_ACCESS_TOKEN` | Token de servidor para Conversions API |
| `META_TEST_EVENT_CODE` | Código de prueba temporal, retirar para producción |

No compartas tokens ni los incluyas en variables `NEXT_PUBLIC_`. Después de cambiar
variables públicas, vuelve a compilar y desplegar. La API de Meta solo se invoca
para solicitudes de diagnóstico registradas con permiso de publicidad. El evento
del navegador y el del servidor comparten el ID para deduplicación.

## Eventos y comprobación

- `page_view` de GA4 y `PageView` de Meta en navegación.
- `generate_lead` de GA4 y `Lead` de Meta tras una solicitud confirmada.
- `contact_click`, `click_whatsapp` y `click_phone` en GA4, con `Contact`
  de Meta para canales de contacto.
- Inicio, pasos, errores de formulario y clics de diagnóstico en GA4.
- La conversión de Google Ads se emite solo si se configuran su ID y etiqueta.

En GA4, marca `generate_lead` como evento clave y comprueba Tiempo real o DebugView.
Si utilizas estas vistas de página manuales, desactiva la medición automática
de cambios del historial en la medición mejorada del flujo para evitar duplicados.
En Meta, usa Probar eventos y comprueba que `Lead` del navegador y servidor
se deduplican. Verifica también que el token y el ID del conjunto de datos coinciden.

Antes de sustituir GTM, revisa sus etiquetas y migra cualquier etiqueta adicional
necesaria. El contenedor anterior ya no se carga desde el sitio para evitar dobles
mediciones. Revisa el aviso de privacidad y las preferencias con el responsable
del sitio antes de publicar las campañas.

Ejemplo de URL de campaña

`https://xpertasocial.com/google-ads?utm_source=google&utm_medium=cpc&utm_campaign=google_ads`
