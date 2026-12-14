# DonSordoCalefon como producto operativo

## Producto y arquitectura

La ruta `/` presenta un único botón “INGRESAR”. OAuth valida la identidad y el servidor dirige a `/cliente` para clientes o `/tecnico` para técnicos y administradores; `/caso` permanece como material de portafolio secundario. Se conserva la aplicación React/Vite, sus estilos Mobile-First y todos los assets existentes. Se agrega una API Express en `/api/*`, conectada a MySQL administrado y a almacenamiento durable de objetos para videos y fotos; no se usan escrituras locales del contenedor para datos persistentes.

El inicio de sesión y el registro usan Manus OAuth, el proveedor predeterminado de la plataforma. Cada identidad queda registrada como cliente; sólo `DSC_ADMIN_EMAIL` (dueño) y `DSC_DEVELOPER_EMAIL` (desarrollador) derivan a `admin`; otras cuentas de equipo quedan como `tecnico`. El servidor exige esa allowlist en rutas administrativas y de finanzas, independientemente de los controles visuales.

El checkout del SaaS/PWA usa Mercado Pago Checkout Pro con Preferencias API desde Express. El servidor calcula el total, crea la preferencia en CLP y redirige al checkout alojado; el webhook firmado vuelve a consultar la operación en la API antes de confirmar el pago. El backend rechaza tokens `TEST-` y requiere `MERCADOPAGO_ACCESS_TOKEN` de producción y secreto del webhook. La PWA no recoge ni almacena tarjetas. Una clave pública no se necesita para el checkout alojado. El SDK Android nativo queda pendiente de un proyecto Android separado.

## Estructura

- `src/app/client/` y `src/app/tech/`: experiencias de cliente y técnico/admin; se mantienen los patrones de accesibilidad y diseño ya implementados.
- `src/app/AppProvider.tsx`: lectura/escritura remota de datos, en sustitución del almacenamiento local como fuente compartida.
- `src/app/auth/`: estado de sesión y acceso/registro.
- `server/`: API HTTP, OAuth, sesiones y autorización, migraciones/persistencia MySQL, storage privado, informes y Checkout Pro Mercado Pago.
- `public/manus-routes.json`: inventario de rutas de página visible para la plataforma, excluyendo APIs.
- `src/assets/` y `public/`: conservar las imágenes originales y recortes; no se regeneran ni sobrescriben.

## Diseño

Se conserva la identidad existente azul marino, naranja y blanco, con botones táctiles grandes, precios en pesos chilenos, videos como canal principal y navegación inferior. El estilo combina una interfaz móvil directa con componentes expresivos de marca ya presentes; la tablet amplía el ancho de lectura sin introducir una experiencia de escritorio.

El rol administrador gestiona por separado el valor de visita a domicilio y la tarifa de reparación, además de productos, estados de trabajos e informes. El cliente ve la cotización visual, puede aceptar o rechazarla y paga el total autorizado mediante Mercado Pago. Los reportes distinguen solicitudes, cotizaciones, trabajos aceptados/completados y pagos confirmados.

Los pagos aprobados se concilian mediante un webhook HMAC que vuelve a consultar el pago con Mercado Pago y comprueba orden externa, monto y moneda antes de actualizar el estado. El retorno del navegador sólo muestra éxito cuando el endpoint privado de estado confirma `authorized`. `COMISION_PORCENTAJE` (10% predeterminado) se guarda por orden como tasa aplicada, comisión del desarrollador y saldo neto del dueño; el panel protegido añade resumen mensual y exportación CSV. El modelo aún no asigna órdenes a técnicos individuales, por lo que el resumen del técnico refleja el acumulado del negocio.

## Gestión de equipo

El administrador principal puede invitar cuentas Manus por correo y asignar los roles `tecnico` o `admin` desde la pestaña Equipo del panel. Las asignaciones por correo permiten dar acceso antes del primer inicio de sesión; al autenticar, el servidor sincroniza el rol con el perfil de usuario. Técnicos pueden revisar solicitudes y responder con videos/cotizaciones; solo administradores pueden editar tarifas, tienda, informes y membresías. La cuenta administradora principal y el último administrador no pueden retirarse desde la interfaz.

## Ampliación MVP: perfil, videos temporales y pagos

La app web existente se mantiene como cliente móvil/PWA y como Dashboard SaaS. El registro añade RUT, nombres, domicilio, cantidad de baños y llaves de agua caliente; esos datos se guardan en MySQL y se exigen antes de crear solicitudes. La captura de falla debe durar al menos 60 segundos y no incluye pista de audio. Al terminar la carga, el servidor valida tamaño y duración real del archivo con `ffprobe` antes de admitir la solicitud.

Cada objeto de video privado conserva su índice en MySQL y una fecha límite inmutable de cinco días desde la carga verificada. Las URLs de lectura vencen por autorización al cumplirse el plazo. Cliente y equipo pueden iniciar una descarga autorizada antes del vencimiento, dejando una marca de descarga en el registro. El almacenamiento Runtime no ofrece borrado físico, por lo que el producto no declara purga automática hasta habilitar una operación de operador compatible; los datos vencidos se bloquean desde la aplicación.

El Dashboard incorpora vistas de pagos/comprobantes y videos temporales con tiempo restante y descarga. El backend registra referencias Mercado Pago y confirma pagos desde notificaciones validadas por API. Cuando Mercado Pago no entrega un enlace de recibo, se guarda la referencia externa y el cliente consulta su voucher en la actividad de su cuenta Mercado Pago. No se genera un PDF tributario propio ni se emite boleta SII.

Este proyecto sigue siendo Web React/Vite + Express + MySQL administrado. No se reemplaza ni reinicializa por Expo, porque eso pondría en riesgo la aplicación SaaS actual. La configuración web no produce un APK; el APK Android exige un proyecto móvil Expo separado y un build de Android iniciado por el dueño en Dashboard. La app actual conserva manifest e instalación PWA como acceso móvil.

## Estructura extendida

- `src/app/AppRoot.tsx` y `src/app/client/ClientApp.tsx`: autenticación, captura y mantenimiento del perfil cliente.
- `src/app/media.tsx` y `src/app/ui.tsx`: cámara sin audio, duración mínima y reproductores/descargas autorizadas.
- `src/app/tech/TechApp.tsx`: bandeja, tienda, equipo, informes, pagos/comprobantes y videos temporales.
- `server/api.ts`: autorización por rol/propiedad, perfiles, límites temporales, descargas y pagos.
- `server/db.ts`: migraciones aditivas para perfil, vencimiento y auditoría de descargas.
