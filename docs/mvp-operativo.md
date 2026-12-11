# MVP operativo de DonSordoCalefon

El producto actual es una aplicación web mobile-first con backend y panel SaaS. Esta versión amplía el flujo de perfil, solicitudes en video, cotizaciones, productos, pagos y control de vencimientos. La app usa Manus OAuth para la sesión, MySQL administrado para datos, almacenamiento privado para medios y Transbank Webpay Plus para pagos.

## Estado de entrega

| Capacidad | Estado en el proyecto | Alcance real |
|---|---|---|
| Cliente móvil | React 19 + Vite como web/PWA | Registro Manus OAuth y solicitud visual. No es un APK nativo. |
| Panel SaaS | React + Express | Bandeja, respuestas, tarifas, equipo, tienda, reportes, pagos y videos temporales. |
| Video LSCh | Grabación/reproducción sin pista de audio | Los videos de falla exigen 60 segundos tanto en la interfaz como en la API; `ffprobe` también rechaza medios que contengan una pista de audio. |
| TTL de cinco días | Fecha de expiración, contador cliente/Dashboard y bloqueo al vencer | Registro y acceso expiran. La eliminación física no está automatizada porque Runtime Storage no expone borrado de objetos. |
| Webpay | SDK Transbank en modo integración | La producción requiere las credenciales del comercio. No se guardan datos de tarjeta. |
| Comprobante y boleta | PDF simplificado disponible en la app y el panel después de un pago autorizado | El PDF dice que no es boleta tributaria. Emitir boletas oficiales necesita integrar y validar SII o un proveedor de facturación electrónica. |
| APK Android | Pendiente | El build web no produce APK. Requiere una app nativa vinculada a la API y un build Android desde Dashboard. |

## Stack recomendado

Mantener el SaaS que ya existe: React, TypeScript y Vite para la interfaz; Express para API y autorización; MySQL administrado para registros; almacenamiento privado de objetos para los videos; y Transbank Webpay Plus para el checkout. Esta arquitectura preserva la tienda, la administración y la base compartida existentes.

Para Android, la ruta de menor duplicación es Expo Router con React Native y TypeScript como cliente nativo separado. Puede reutilizar la API Express y los contratos de datos del SaaS. No se debe convertir ni reinicializar el proyecto web existente para crear ese cliente, porque son productos de ejecución distintos. La descarga del APK debe ejecutarse como build Android del proyecto nativo desde Dashboard; esta sesión no genera ni firma el APK.

Para cumplir la purga física a cinco días, habilitar una regla de ciclo de vida en el almacenamiento que borre objetos por prefijo/fecha o un servicio de operador autorizado que borre claves vencidas. Hasta probar una de esas vías, el backend bloquea el acceso y registra la expiración, pero el objeto subyacente puede permanecer almacenado.

## Entidades y relaciones

| Entidad | Campos principales | Relaciones y uso |
|---|---|---|
| `users` | `open_id`, `email`, `name`, `role`, `rut`, `address`, `bathrooms`, `hot_water_taps`, `created_at`, `updated_at` | Una fila por identidad OAuth. El perfil contiene los datos declarados por el cliente. Roles permitidos: cliente, técnico y admin. |
| `team_access` | `email`, `role`, `created_by`, `created_at`, `updated_at` | Lista de permisos por correo. Se consulta al autenticar. El correo principal permanece admin. |
| `service_requests` | `id`, `client_id`, `client_name`, `status`, `client_video_id`, `technician_video_id`, `client_rut`, `client_address`, `bathrooms`, `hot_water_taps`, `visit_fee`, `repair_price`, `total_price`, `created_at`, `responded_at` | Pertenece a un cliente; relaciona video de falla y respuesta. Guarda snapshot del domicilio para la visita. |
| `media` | `id`, `owner_id`, `purpose`, `object_key`, `mime`, `bytes`, `duration_seconds`, `created_at`, `uploaded_at`, `expires_at`, `downloaded_at` | Índice de objetos en almacenamiento privado. La finalización valida bytes y duración desde el objeto; `uploaded_at` hace idempotente el inicio del TTL. `purpose` diferencia video de cliente, respuesta técnica e imagen de producto. |
| `products` | `id`, `name`, `brand`, `price`, `stock`, `photo_url`, `created_at`, `active` | Catálogo de repuestos administrado por el equipo autorizado; al pagar se reserva inventario. Las marcas ingresadas no se verifican en un registro externo. |
| `payment_orders` | `id`, `user_id`, `request_id`, `kind`, `buy_order`, `session_id`, `tbk_token`, `amount`, `status`, `stock_reserved`, `authorization_code`, `created_at`, `paid_at`, `items_json` | Pedido de pago de reparación o tienda. Se confirma contra Transbank antes de marcar autorizado. |
| `payment_receipts` | `id`, `payment_order_id`, `user_id`, `receipt_code`, `amount`, `kind`, `request_id`, `issued_at` | Recibo descargable en PDF creado solo tras autorización de Webpay; no reemplaza una boleta SII. |
| `settings` | `setting_key`, `setting_value`, `updated_at` | Tarifas de domicilio y reparación inicial. |

Relaciones lógicas: `users.open_id → service_requests.client_id`; `service_requests.client_video_id/technician_video_id → media.id`; `payment_orders.user_id → users.open_id`; `payment_orders.request_id → service_requests.id`. El backend filtra cada solicitud por dueño o rol de equipo; los videos se guardan con claves `private/` y solo se leen con autorización.

## Estructura del proyecto

```text
/home/ubuntu/donsordo/
├── src/
│   ├── app/
│   │   ├── AppRoot.tsx              # sesión OAuth y rutas cliente/técnico
│   │   ├── AppProvider.tsx          # lectura/escritura de API
│   │   ├── media.tsx                # reproducción y descarga autorizada
│   │   ├── ui.tsx                   # controles y cámara sin audio
│   │   ├── client/ClientApp.tsx     # registro, perfil, solicitudes, cotización y tienda
│   │   └── tech/TechApp.tsx         # bandeja y panel administrativo
│   └── assets/                      # imágenes y recortes originales preservados
├── server/
│   ├── api.ts                       # OAuth, roles, solicitudes, medios, pagos y tienda
│   ├── db.ts                        # MySQL y migraciones aditivas
│   ├── receipt-pdf.ts               # Comprobante de pago simplificado en PDF
│   ├── video-validation.ts          # Duración, pistas de audio y regla TTL
│   └── index.ts                     # servidor Express
├── public/
│   ├── manifest.webmanifest         # instalación PWA
│   └── manus-routes.json            # rutas de la interfaz
├── docs/
│   └── mvp-operativo.md             # esta guía
├── plan.md
└── TODO.md
```

## Pantallas y flujos funcionales

- **Registro y perfil:** OAuth Manus autentica la identidad. Al primer acceso del cliente se solicitan RUT validado, nombres, domicilio, baños y llaves de agua caliente. El perfil puede editarse desde “Mi perfil”.
- **Inicio y solicitud:** botón principal abre la cámara trasera con audio desactivado. La interfaz impide detener antes de 60 segundos y lee metadatos de archivos locales. Tras la carga, el servidor valida el tamaño y la duración real del objeto con `ffprobe`; solo admite una falla de 60 segundos o más.
- **Bandeja y visor:** cliente y equipo reproducen solicitudes según permisos. El técnico ve RUT, domicilio y conteo de artefactos de la solicitud; el video privado se expone mediante URL firmada breve.
- **Presupuesto:** el técnico graba una respuesta en LSCh y establece reparación en CLP. El sistema suma la tarifa de domicilio. El cliente puede aceptar o rechazar y pagar con Webpay.
- **Tienda:** administración publica marca, producto, fotos, precios y stock. El checkout reserva unidades; al autorizarse el pago se confirma la venta y al fallar/cancelarse se libera la reserva.
- **Pagos y comprobantes:** el dashboard muestra cliente, importe, estado, referencia Transbank y fecha de autorización. Un PDF simplificado se crea tras el pago y queda en la app; no sustituye la boleta tributaria del SII.
- **Videos temporales:** el panel cuenta el tiempo hasta cinco días desde la carga. Cliente y técnico solicitan la descarga antes del límite. La API registra la solicitud y bloquea reproducción/descarga al expirar. La copia recuperable después del vencimiento es la que el usuario guardó en su dispositivo.

## Endpoints base

| Método y ruta | Propósito |
|---|---|
| `GET /api/profile` y `PUT /api/profile` | Leer y guardar el perfil cliente. |
| `GET /api/data` | Solicitudes, productos, tarifas y perfil de la sesión. |
| `POST /api/media/ticket` | Validar rol, tipo y duración; crear índice y URL firmada de carga. |
| `POST /api/media/:id/complete` | Verificar objeto, tamaño y duración real; fijar una sola vez el TTL de cinco días desde la carga confirmada. |
| `POST /api/requests` | Crear solicitud con video validado y snapshot del domicilio. |
| `GET /api/media/:id/url` | Emitir URL privada breve si hay permiso y no venció. |
| `GET /api/media/:id/download` | Auditar y preparar descarga autorizada previa al vencimiento. |
| `GET /api/admin/media` | Listar vencimientos para el administrador. |
| `GET /api/admin/payments` | Consultar órdenes y estados de cobro. |
| `GET /api/receipts` y `GET /api/receipts/:id.pdf` | Listar comprobantes propios y descargar PDF autorizado. |
| `PATCH /api/products/:id` | Actualizar marca, precio, nombre y stock del repuesto. |
| `POST /api/payments/checkout` | Crear pago Webpay de reparación o tienda. |
| `POST /api/requests/:id/quote` | Guardar respuesta técnica en video y cotización. |

## Fases de implementación

**MVP actual:** app cliente web/PWA, perfiles y roles, solicitudes de video asíncronas, respuestas técnicas, precios, tienda, Webpay en integración, métricas de pagos y contador de vencimiento con descarga previa.

**Cierre del MVP:** habilitar credenciales productivas de Webpay; probar una estrategia de borrado físico de objetos a los cinco días; vincular integración oficial SII/proveedor para emitir boletas; y validar flujos de pago y medios con cuentas de prueba sin datos de producción.

**Android:** crear un cliente Expo Router separado, conectar OAuth/API/storage, probar cámara, carga y descarga en un dispositivo Android, configurar icono y nombre, y generar un APK firmado desde Dashboard. Publicar en Play Store sería un paso posterior y requeriría AAB.

**V2:** seguimiento de despacho de repuestos, auditoría de acciones por técnico, notificaciones visuales, filtros/estadísticas por período, políticas explícitas de consentimiento y retención, y pruebas de accesibilidad con usuarios sordos de Chile.

Para los comandos de desarrollo, variables de entorno y pruebas automatizadas de video/PDF, consultar `docs/ejecucion-mvp.md`.

## Accesibilidad visual

Usar LSCh grabada como canal principal, nunca videollamada ni audio. Mantener controles grandes con verbos concretos, alto contraste azul marino/naranja/blanco, estados que combinan color con texto e icono, importes CLP destacados, subtítulos/instrucciones breves y señales visuales de progreso. No depender de sonido, vibración como único aviso ni códigos de color aislados. En tablet, ampliar el ancho de lectura sin cambiar el flujo de una mano ni convertir el diseño en escritorio.
