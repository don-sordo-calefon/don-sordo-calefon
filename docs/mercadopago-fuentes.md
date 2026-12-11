# Referencias oficiales para Mercado Pago

El SaaS/PWA puede iniciar Checkout Pro mediante una preferencia creada en `POST https://api.mercadopago.com/checkout/preferences`. La solicitud lleva `Authorization: Bearer <Access Token>` y permite declarar ítems, moneda, `external_reference`, `back_urls` y `notification_url`. La respuesta incluye `id` e `init_point`, que es la URL de checkout que abre la app web móvil. En este MVP se usa `CLP` y la referencia externa apunta a la orden local.[1]

Mercado Pago documenta Webhooks con una firma `x-signature` y el encabezado `x-request-id`. La notificación de pago incluye `data.id`; después de validar la firma, el backend consulta el pago en `/v1/payments/{id}`. El webhook debe contestar HTTP 200 o 201 para reconocer la recepción.[2] La aplicación compara el `external_reference`, `transaction_amount` y `currency_id` del pago consultado con la orden local antes de cambiar el estado.[3]

La documentación separa la integración para sitios web y la integración móvil Java/Kotlin. Los SDK móviles nativos requieren un proyecto Android; esta base existente es React/Vite PWA y por eso abre el checkout alojado en un navegador móvil. El Access Token se usa solo en el backend. Una Public Key se usa cuando una interfaz SDK/Brick de tarjetas se inicializa en el cliente, y no es necesaria para la redirección a Checkout Pro desde esta PWA.[4] [5]

El backend no produce un PDF de recibo propio. Si la respuesta de pago incluye `transaction_details.external_resource_url` con un host de Mercado Pago, se ofrece como enlace externo; si no, la interfaz conserva el identificador del pago para consultarlo en la actividad de Mercado Pago. La documentación de `GET /v1/payments/{id}` no garantiza un enlace de voucher para todos los métodos.[3]

## Referencias

[1]: https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro-preferences/create-preference/post "Crear preferencia de Checkout Pro"
[2]: https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/additional-content/notifications/webhooks "Webhooks de Mercado Pago"
[3]: https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro-preferences/get-payment/get "Obtener pago"
[4]: https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/mobile-integration/java-kotlin "Checkout Pro móvil para Java o Kotlin"
[5]: https://www.mercadopago.com/developers/en/docs/sdks-library/landing "SDKs oficiales de Mercado Pago"
