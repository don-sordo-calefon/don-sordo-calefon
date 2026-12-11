# Fuentes para Webpay Plus

Investigación técnica inicial para conectar pagos en Don Sordo Calefón.

- Transbank Developers, documentación Webpay Plus: https://www.transbankdevelopers.cl/documentacion/webpay-plus
  - El sitio describe Webpay Plus como autorización financiera con tarjetas de crédito y débito Redcompra. La integración debe avanzar con creación y confirmación de transacción desde el servidor, y la aceptación final del pago no debe inferirse solo por volver a la URL de retorno.
- Transbank Developers, SDK oficial Node.js: https://github.com/TransbankDevelopers/transbank-sdk-nodejs
  - Repositorio oficial. Recomienda Node.js 18+ y `npm install transbank-sdk`; enlaza documentación general, ambientes y referencia de Webpay.

Decisiones técnicas del proyecto:

- Mantener el código y los recortes de marca ya existentes en `src/assets/` y los originales aportados en `/home/ubuntu/upload/`; no reescribirlos ni reemplazarlos.
- Webpay requiere servidor para custodiar `Tbk-Api-Key-Secret`, crear la transacción y confirmar su resultado. No exponer secretos al navegador.
- El portal Webdev soporta backend en contenedor y base MySQL administrada; los ficheros del contenedor son efímeros, por lo que la persistencia comercial debe usar la base gestionada.
- Se necesita credencial del comercio Transbank para pasar de pruebas a producción. No ejecutar pagos de clientes ni declarar producción activa sin esas credenciales y pruebas del comercio.
- Falta el siguiente cambio de arquitectura: habilitar `features.server` y base de datos, crear API con sesiones/roles cliente y admin, tarifas configurables de domicilio/reparación, gestión de productos y reportes, y endpoints de creación/retorno/confirmación Webpay.


## Flujo y prueba de integración

La documentación oficial indica que Webpay devuelve `token` y `url` al crear una transacción. El comercio redirige con un formulario HTTP POST cuyo campo oculto se llama `token_ws`. Después de la autorización, el comercio confirma el token por servidor con el método `commit`; el pago solo se considera autorizado si `status === "AUTHORIZED"` y `response_code === 0`. Fuente: https://www.transbankdevelopers.cl/documentacion/webpay-plus

El SDK oficial `transbank-sdk` expone `WebpayPlus.Transaction.buildForIntegration(commerceCode, apiKey)`, `create(buyOrder, sessionId, amount, returnUrl)` y `commit(token)`. El repositorio oficial y su instalación están en https://github.com/TransbankDevelopers/transbank-sdk-nodejs . La versión consultada durante la implementación es 6.1.1.

Transbank publica el comercio de pruebas Webpay Plus como código `597055555532` y la llave de integración `579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C`. En integración, la documentación ofrece además la tarjeta de prueba Visa `4051885600446623`, CVV `123`, vencimiento futuro, y autenticación de banco con RUT `11.111.111-1` y clave `123`. Fuente: https://www.transbankdevelopers.cl/documentacion/webpay-plus . Esas credenciales de integración son públicas y no son las credenciales de producción del comercio.
