# Ejecución y verificación de la fase funcional

Esta fase amplía el proyecto existente. No cambia el modelo cliente/técnico, el esquema React/Express ni el ingreso OAuth. El build web/PWA es instalable desde Android, pero no produce un APK nativo.

## Funciones añadidas

La cámara solicita video sin audio. El servidor descarga el objeto privado al completar la carga, comprueba tamaño y metadatos reales con `ffprobe`, y rechaza archivos que tengan una pista de audio. Una falla debe durar al menos 60 segundos. La respuesta técnica sigue siendo grabada y asíncrona.

El reloj de cinco días empieza una sola vez cuando el servidor confirma la carga. Cliente y técnico ven días, horas y minutos restantes hasta que vence el acceso. La API deja de emitir enlaces y de servir descargas al vencer. El botón de descarga guarda una copia local antes del límite.

El catálogo guarda marca, nombre, precio CLP, foto y stock. Webpay reserva unidades en una transacción antes de iniciar el pago. Los pagos autorizados conservan la reserva como venta; los cancelados o fallidos la liberan. Una reserva pendiente se libera al pasar 15 minutos cuando se inicia otro checkout. El catálogo heredado parte con stock cero y marca por confirmar para que administración registre datos reales.

Tras la autorización de Webpay se registra un comprobante de pago y la aplicación genera un PDF descargable para cliente y técnico. El PDF dice expresamente que no es una boleta tributaria SII.

## Ejecutar en el proyecto Manus

El entorno del proyecto ya configura el servidor, la base administrada y el storage. En ese entorno, el servidor de desarrollo usa:

```bash
pnpm install --frozen-lockfile
pnpm run dev
```

La entrada de producción y su health check se verifican con:

```bash
pnpm run build
pnpm run start
# GET /api/health
```

El contenedor instala `ffmpeg`/`ffprobe` mediante `Dockerfile`. Para un entorno local externo, copie las variables desde su configuración segura de Manus; no añada valores secretos al repositorio ni a `VITE_*`.

## Variables de entorno

- `DATABASE_URL`: conexión MySQL administrada.
- `MANUS_PROJECT_ID`, `MANUS_JWT_SECRET`, `MANUS_OAUTH_API_URL` y `MANUS_OAUTH_PORTAL_URL`: sesión y OAuth Manus.
- `MANUS_API_URL` y `MANUS_API_KEY`: transferencias firmadas a Storage desde el backend.
- `DSC_ADMIN_EMAIL`: correo del administrador principal.
- `TRANSBANK_ENV`: `integration` o `production`; el modo de integración es el comportamiento normal.
- `TRANSBANK_COMMERCE_CODE` y `TRANSBANK_API_KEY_SECRET`: requeridos solo en `production`.
- `PORT`: puerto Express en producción; predeterminado `3000`.

El Preview vigente mostró `GET /api/health` con `200` y entregó `/manus-routes.json` como JSON. La configuración mantiene `publishing.auto_publish=false`.

## Pruebas reproducibles

```bash
pnpm run test:rules
```

Los tests generan videos y un PDF temporales fuera del proyecto. Comprueban 59/60 segundos, rechazo de audio, TTL exacto de cinco días, cálculo de carrito CLP, rechazo de stock insuficiente, validez de PDF y advertencia SII. Las pruebas no crean solicitudes ni pagos y no escriben datos de negocio en MySQL.

Completar una carga, solicitar una respuesta o iniciar un pago requiere sesión y modifica datos de negocio; esas operaciones no forman parte de esta prueba local automatizada.

## Pendientes que necesitan capacidades externas

Runtime Storage ofrece carga y descarga firmada, pero no listado ni borrado de objetos. La aplicación bloquea el acceso al expirar, pero **el objeto puede permanecer físicamente en la nube**. La purga automática real requiere una política de ciclo de vida o una credencial/API de operador con permiso de borrado y un scheduler probado contra la versión publicada. No se creó un job que falle contra código todavía no publicado.

La aplicación no se publicó. Por eso no está instalado un Heartbeat que invoque una purga en producción. Webpay producción requiere credenciales del comercio. Los PDFs son comprobantes simplificados y no sustituyen la emisión de boletas electrónicas autorizada por SII.

Las marcas las ingresa el administrador. El sistema guarda la marca indicada, pero no consulta un registro externo de marcas ni certifica su registro legal.
