# DonSordoCalefon · MVP operativo móvil y SaaS

## App cliente, identidad y perfil

- [x] `/` abre la experiencia del cliente; `/tecnico` restringe el panel al equipo; `/caso` conserva el portafolio secundario.
- [x] Se conserva la identidad azul marino/naranja/blanco, los assets originales y la interfaz mobile-first con navegación inferior.
- [x] Después del inicio de sesión Manus, el cliente completa RUT validado, nombres, domicilio/dirección, cantidad de baños y cantidad de llaves de agua caliente. El perfil persiste en MySQL y los datos quedan copiados en cada solicitud.
- [x] El cliente graba video sin audio; el servidor usa `ffprobe` para verificar pista de audio, archivo y duración real, y bloquea fallas menores a 60 segundos. La comunicación permanece asíncrona, sin videollamadas.
- [x] El cliente revisa solicitudes, videos privados, respuestas en LSCh, cotizaciones CLP, decisiones y pagos.

## Bandeja técnica, cotizaciones y equipo

- [x] La cuenta principal `Donsordocalefon@gmail.com` tiene rol admin; las cuentas separadas conservan roles verificados por servidor.
- [x] El admin agrega por correo cuentas con roles técnico/admin; el técnico atiende solicitudes y responde con video/cotización; el dueño principal conserva control total.
- [x] La bandeja muestra el video de entrada, los datos de domicilio y su fecha límite; el equipo responde en forma asíncrona con video LSCh y presupuesto en pesos.
- [x] El precio usa las tarifas administradas de visita a domicilio y reparación; el cliente puede aceptar o rechazar.
- [x] El Dashboard permite publicar y editar marca, nombre, foto, precio y stock; la tienda muestra marca y disponibilidad. El checkout reserva stock y el webhook de Mercado Pago confirma el pedido.

## Videos privados, expiración y descargas

- [x] Los videos quedan bajo claves privadas; el backend autoriza acceso al dueño de la solicitud o al equipo técnico y entrega URLs firmadas breves.
- [x] Cada carga verificada fija una sola fecha límite a cinco días; el endpoint de finalización no reinicia el plazo. Cliente y Dashboard muestran cuándo vence el acceso; backend bloquea reproducciones y descargas al vencer. El objeto aún puede permanecer en Storage.
- [x] Cliente y técnico pueden descargar antes del vencimiento; se registra la transferencia del video. RN-02: después de expirar, la recuperación disponible al usuario es la copia descargada a su dispositivo antes del límite.
- [ ] Los objetos se borran físicamente en la nube al cumplir cinco días. Runtime Storage no expone borrado/listado; requiere política de ciclo de vida o API/credencial de operador. El proyecto no se publicó ni se creó un job que apunte a producción.

## Pagos, comprobantes y cumplimiento

- [x] Backend crea una preferencia Mercado Pago en CLP con el total de reparación o artículos calculado/validado por servidor; cliente abre Checkout Pro móvil alojado por Mercado Pago.
- [x] Webhook Mercado Pago exige firma válida y vuelve a consultar el pago por API; confirma solo si external_reference, monto y moneda coinciden con la orden local. Los reintentos idempotentes conservan el pago autorizado; el retorno del navegador no confirma pagos.
- [x] El cliente muestra “Pago Exitoso” únicamente después de que el endpoint autenticado de estado devuelva `authorized`; el Dashboard muestra referencias y estados reportados por backend.
- [ ] El cobro se acredita en la cuenta Mercado Pago del técnico; retiros a banco se gestionan manualmente o desde la propia cuenta Mercado Pago, nunca desde la app.
- [ ] Credenciales de producción Mercado Pago y secreto de Webhook se guardan en el entorno privado. La clave pública solo se usa si se incorpora un SDK/Brick de tarjeta nativo o integrado, no en el checkout alojado de esta PWA.
- [ ] La app actual es web/PWA: integrar el SDK de Mercado Pago Android (Card Payment Brick/Core Methods) y generar un APK nativo requiere un cliente Android separado.
- [ ] Emitir boleta electrónica chilena queda fuera de alcance. Mercado Pago entrega su comprobante/voucher; no reemplaza una boleta tributaria SII.
- [ ] El sistema guarda el nombre de marca introducido por administración, pero aún no valida marcas contra un registro oficial.
- [ ] La liberación automática de reservas de stock abandonadas requiere scheduler; por ahora una reserva vencida se recupera cuando se inicia otro checkout.

## Android y entrega

- [ ] Preparar app nativa Android asociada al sistema y generar APK firmado para instalación. El proyecto web/PWA actual no genera un APK.
- [x] La experiencia web conserva manifest PWA e incluye captura móvil de cámara con audio desactivado.
- [x] Build TypeScript/Vite y `pnpm run test:rules` pasan: duración 59/60 s, audio, TTL, stock/cantidades y PDF legado. Preview sirve la app y `/api/health` responde 200. Mantener publicación desactivada.


## Ajustes finales de acceso y producción

- [x] Pantallas largas: `html`, `body`, `#root` y el acceso de autenticación permiten altura/scroll vertical móvil; se conserva el scroll horizontal independiente del menú inferior.
- [x] La portada `/` ofrece un único botón “INGRESAR”; OAuth calcula el rol con la cuenta y el servidor redirige clientes a `/cliente` y técnicos/admin a `/tecnico`. Las rutas de rol conservan su protección, y el backend rechaza el acceso técnico de cuentas no autorizadas.
- [x] Mercado Pago: el checkout sólo lee `MERCADOPAGO_ACCESS_TOKEN` en backend y rechaza explícitamente tokens `TEST-`; la interfaz no anuncia sandbox/pruebas y abre Checkout Pro con el enlace devuelto por el servidor.
- [x] Administración: `DSC_ADMIN_EMAIL` y `DSC_DEVELOPER_EMAIL` son la única allowlist para endpoints administrativos, informes, pagos y logs; las invitaciones de equipo sólo conceden rol técnico. Errores del backend se almacenan con área y responsable y se muestran en la pestaña privada “Errores”.
- [ ] Configurar el valor real de `DSC_DEVELOPER_EMAIL` y verificar que `MERCADOPAGO_ACCESS_TOKEN` comienza con `APP_USR-` y corresponde al vendedor correcto antes de habilitar cobros de clientes.

## Webhook y módulo financiero

- [x] `/api/mercadopago/webhook` valida la firma HMAC de Mercado Pago, consulta el pago en la API con el Access Token, valida identidad externa, CLP y monto, y actualiza la orden y solicitud o pedido. Los callbacks repetidos del mismo pago mantienen la aprobación.
- [x] Tras volver del Checkout, el cliente consulta el estado autenticado de la orden y solo anuncia “Pago Exitoso” si el backend responde `authorized`; mientras el webhook se procesa, muestra verificación, nunca éxito anticipado.
- [x] `COMISION_PORCENTAJE` configura la comisión (por defecto 10%, hasta dos decimales); al aprobar, el backend persiste tasa, comisión del desarrollador y saldo neto del dueño, y completa valores faltantes de órdenes ya autorizadas al aplicar la primera migración financiera.
- [x] La pestaña “Finanzas” y la descarga mensual CSV pasan por `adminOnly`, igual que errores, informes y pagos. El CSV contiene fecha, cliente, tipo, orden, monto, tasa aplicada, comisión y saldo del dueño.
- [x] La bandeja técnica muestra “Mis ganancias netas” a partir de pagos aprobados menos comisión. Como el modelo actual no asigna cada orden a un técnico individual, el valor es un acumulado del negocio y así se informa en pantalla.
- [ ] Configurar en el entorno de ejecución `MERCADOPAGO_ACCESS_TOKEN` de producción, `MERCADOPAGO_WEBHOOK_SECRET`, `COMISION_PORCENTAJE`, `DSC_ADMIN_EMAIL` y `DSC_DEVELOPER_EMAIL`; registrar `/api/mercadopago/webhook` en la aplicación de Mercado Pago y comprobarla con credenciales de producción sin efectuar pagos reales durante la validación de código.
