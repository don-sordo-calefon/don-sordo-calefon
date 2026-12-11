# Don Sordo Calefón · PWA + caso de estudio

Aplicación 100% visual (video + Lengua de Señas Chilena) para que la comunidad sorda pida reparaciones de calefones en Chile. Este repositorio contiene dos piezas que comparten marca y estilos:

| Ruta | Qué es |
| --- | --- |
| `/` y `/cliente` | App del cliente: inicio directo para grabar el problema, solicitudes, cotización en video, aceptar/rechazar y tienda con carrito. |
| `/caso` | Caso de estudio visual (secundario, separado de la aplicación). |
| `/tecnico` | Panel de Don Sordo: bandeja de videos, respuesta grabada en señas, cotizador con teclado numérico y gestión de la tienda. |

Stack: React 19 + TypeScript + Vite 6, CSS propio con tokens de marca, PWA con manifest y service worker. Sin backend: los datos viven en el dispositivo con IndexedDB.

## Estructura

```
src/
  app/
    AppRoot.tsx          # app en /, panel en /tecnico, caso en /caso
    AppProvider.tsx      # estado global + acciones sobre la base local
    db.ts                # IndexedDB, semilla y sincronización entre pestañas
    media.tsx            # hook de cámara/MediaRecorder + reproductor
    ui.tsx               # barra, navegación inferior, grabador, teclado de precio
    icons.tsx            # iconos SVG
    types.ts             # modelo de datos y formato de pesos
    client/ClientApp.tsx # inicio, grabación, solicitudes, tienda y carrito
    tech/TechApp.tsx     # bandeja, respuesta con video, cotizador, tienda
    app.css              # estilos mobile-first (celular y tablet)
  components/, data/     # piezas del caso de estudio
public/
  manifest.webmanifest   # instalación PWA (inicio en /)
  sw.js                  # caché del shell para uso sin conexión
  pwa-192.png, pwa-512.png, pwa-maskable.png, apple-touch-icon.png
```

## Base de datos (IndexedDB `donsordo`, versión 1)

| Store | Clave | Campos | Uso |
| --- | --- | --- | --- |
| `usuarios` | `id` | `rol` (`cliente` \| `tecnico`), `nombre`, `avatar` | Cliente demo (Camila) y Don Sordo. |
| `solicitudes` | `id` | `clienteId`, `clienteNombre`, `creadaEn`, `estado`, `videoCliente`, `videoTecnico?`, `precio?`, `respondidaEn?` | Una fila por reparación. Índice `creadaEn`. |
| `videos` | `id` | `blob`, `mime`, `duracion`, `creadoEn`, `origen` | El video queda guardado como Blob; se reproduce con `URL.createObjectURL`. |
| `productos` | `id` | `nombre`, `precio`, `foto` (URL o data URL), `creadoEn` | Catálogo de repuestos que administra el técnico. |

Estados de una solicitud: `enviada` → `respondida` → `aceptada` | `rechazada`.

Las escrituras avisan por `BroadcastChannel` (`donsordo-sync`), así que si tienes `/cliente` y `/tecnico` abiertos en dos pestañas del mismo navegador, el video y la cotización aparecen al instante en la otra vista.

## Flujo

1. El cliente toca **GRABAR PROBLEMA**, graba hasta 60 segundos y envía el video.
2. El video aparece en la bandeja de Don Sordo con el estado "En revisión".
3. Don Sordo graba su diagnóstico en señas, lo confirma y escribe el precio con el teclado gigante ($10.000, $20.000, $45.000, $50.000 o cualquier monto).
4. El cliente ve el video de respuesta, el recuadro naranja con el precio y decide con **ACEPTAR** (verde) o **RECHAZAR** (rojo).

La cámara usa `getUserMedia` + `MediaRecorder` (mp4 en iOS, webm en Android/Chrome). Si el navegador no tiene cámara o se niega el permiso, el grabador ofrece elegir un video guardado, para que el flujo se pueda probar igual.

## PWA

El manifest declara inicio en `/`, modo `standalone`, orientación vertical e íconos 192/512 y maskable. El service worker cachea el shell y responde con `index.html` cuando no hay red. Se registra solo en producción.

## Probar

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm build
```

Para el flujo completo, abre `/cliente` en una pestaña y `/tecnico` en otra del mismo navegador. En el celular, la cámara funciona sobre HTTPS. En la tienda del técnico hay un enlace para borrar los videos de prueba.

## Límite actual

La aplicación abre en su flujo de trabajo, no en el caso de estudio. La persistencia de esta versión es local al navegador: cliente y técnico comparten solicitudes al usar el mismo dispositivo/navegador (o dos pestañas), pero aún no sincroniza casas y talleres distintos. Para operación remota multiusuario falta conectar una API autenticada, base de datos compartida, almacenamiento de video privado y notificaciones; no se deben usar videos de clientes reales hasta integrar esos servicios.
