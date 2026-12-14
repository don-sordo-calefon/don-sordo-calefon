# Cierre, instalación y pruebas de CalefónSordo

## Estado real al 9 de diciembre de 2026

El repositorio `/home/ubuntu/donsordo` contiene una PWA/SaaS React, Vite y Express. No contiene proyecto Android Gradle, `AndroidManifest.xml`, `gradlew` ni APK. Por ello no se puede generar ni instalar un APK a partir de este repositorio. Tampoco se publicará ni se habilitará producción en esta fase.

La compilación verificada falla en `server/api.ts`: quedan dos referencias a `webpayTransaction` sin definición. `pnpm run test:rules` sí pasa las reglas de vídeo (duración de 60 segundos y TTL), tienda/stock y Mercado Pago. `git diff --check` pasa. El código modificado aún no está respaldado en un commit.

## 1. APK Android: lo que se podrá hacer cuando exista el proyecto nativo

Estos comandos son el flujo estándar de Android. **No funcionarán dentro del repositorio actual** hasta que exista un módulo Android Gradle y el backend PWA/SaaS esté compilando. No generan APK desde React/Vite por sí solos.

Desde Android Studio, abrir la carpeta raíz del proyecto Android (la que contiene `settings.gradle` o `settings.gradle.kts`), esperar la sincronización Gradle y seleccionar **Build > Generate Signed Bundle / APK > APK > Create new**. Crear el keystore en una ubicación privada fuera del repositorio. Para generarlo desde una terminal con Java:

```bash
keytool -genkeypair -v \
  -keystore "$HOME/.android/calefonsordo-release.jks" \
  -alias calefonsordo \
  -keyalg RSA -keysize 3072 -validity 10000
```

Guardar las contraseñas en un gestor seguro. No subir el keystore ni contraseñas al repositorio. Después de crear la configuración de firma en Android Studio, compilar con **Build > Generate Signed Bundle / APK**, elegir variante `release` y completar la firma. El APK suele quedar en `app/build/outputs/apk/release/app-release.apk`; confirmar la ruta que muestre Android Studio.

Si el módulo ya está configurado para leer secretos de `~/.gradle/gradle.properties`, un ejemplo de propiedades —sin valores reales en Git— es:

```properties
DSC_STORE_FILE=/home/usuario/.android/calefonsordo-release.jks
DSC_STORE_PASSWORD=CAMBIAR
DSC_KEY_ALIAS=calefonsordo
DSC_KEY_PASSWORD=CAMBIAR
```

Instalación por USB, con depuración USB autorizada y `adb` instalado:

```bash
adb devices
adb install -r app/build/outputs/apk/release/app-release.apk
```

Instalación manual: copiar el APK al teléfono, abrirlo desde Archivos y autorizar temporalmente la instalación desde esa fuente si Android lo solicita. No se entrega APK en esta fase porque el módulo nativo no existe.

## 2. Variables y credenciales antes de habilitar el servicio

El servidor lee las variables siguientes. Configurarlas en el gestor de secretos del entorno de despliegue o en un `.env` local ignorado por Git. No poner secretos en React, Vite, el APK, `gradle.properties`, ni en archivos `VITE_*`.

| Variable | Uso y estado |
|---|---|
| `MERCADOPAGO_ACCESS_TOKEN` | Token privado de servidor de la aplicación Mercado Pago Chile. Usar credencial de prueba en sandbox y credencial productiva solo al pasar a producción. |
| `MERCADOPAGO_WEBHOOK_SECRET` | Secreto de firma de notificaciones, configurado en Mercado Pago Developers y en el entorno del backend. El endpoint actual esperado por el código es `/api/mercadopago/webhook`. |
| Public Key | No se usa para Checkout Pro alojado desde esta PWA. Solo sería pertinente para un SDK/Brick nativo o de tarjetas, que no está en este repositorio. No existe aún un campo seguro para Android. |
| `DATABASE_URL` | Conexión MySQL del servidor. Guardar como secreto y usar una base separada de producción para pruebas. |
| `MANUS_API_KEY`, `MANUS_API_URL`, `MANUS_PROJECT_ID`, `MANUS_OAUTH_API_URL`, `MANUS_OAUTH_PORTAL_URL`, `MANUS_JWT_SECRET` | Configuración de OAuth/sesión Manus que la aplicación ya consume. No inventar valores; obtenerlos del proyecto/entorno administrado. |
| `DSC_ADMIN_EMAIL` | Correo autorizado para cuenta administradora, si corresponde al despliegue. |
| `PORT` | Puerto del proceso Express, provisto normalmente por el host. |
| URL pública del backend | Debe ser HTTPS, estable y accesible desde Mercado Pago. La URL de retorno de checkout y la notificación webhook deben apuntar al mismo proyecto desplegado. En local se requiere túnel HTTPS para recibir webhooks; no usar URLs ficticias. |
| Storage privado | La aplicación depende del almacenamiento administrado del proyecto. Debe estar habilitado y comprobarse que las cargas y descargas firmadas funcionan. La política de borrado físico de objetos a cinco días no se ha verificado en esta entrega; el contador/expiración lógica no prueba por sí solo la purga del bucket. |

No hay configuración Gradle ni cliente Android donde introducir Public Key. No colocar Access Token en un cliente. El saldo de pagos aprobados se mantiene en la cuenta Mercado Pago del técnico; el retiro bancario se gestiona desde esa cuenta.

## 3. Pruebas manuales con técnico y cliente de prueba

**Precondición para hacer pruebas de extremo a extremo:** primero corregir el build, terminar de retirar el checkout Webpay de `server/api.ts` y de las interfaces/documentación, desplegar una URL HTTPS y configurar credenciales sandbox y el webhook. En el estado actual no se puede completar la secuencia de pagos porque el build falla.

1. Crear o iniciar sesión como cliente de prueba y completar perfil/dirección. Esperado: rol cliente y sesión separada.
2. Grabar un video visual sin audio de 59 segundos e intentar enviarlo. Esperado: rechazo por duración insuficiente. Grabar uno de al menos 60 segundos. Esperado: acepta subida si Storage está habilitado.
3. Enviar la solicitud. Esperado: aparece como pendiente en la bandeja del técnico con reproductor.
4. Iniciar sesión con la cuenta técnica/admin. Abrir solicitud, ver video y grabar respuesta en LSCh con presupuesto. Esperado: el cliente recibe respuesta grabada y monto CLP. No es videollamada.
5. En la cuenta sandbox del cliente, aceptar y abrir el checkout. Pagar con credenciales/tarjetas de prueba indicadas por Mercado Pago para la cuenta de prueba; no usar tarjetas ni dinero reales. Esperado: retorno al sitio con estado pendiente hasta que el backend verifique la notificación y el pago consultado a la API.
6. Comprobar el estado aprobado y la referencia de pago en la app. El voucher es externo: abrirlo solo si la API devuelve un enlace permitido de Mercado Pago. Si no hay enlace, consultar el pago en la actividad de Mercado Pago con su identificador. No se crea PDF ni boleta SII.
7. Comprobar que la solicitud muestra tiempo restante y descargar el video antes del vencimiento. Verificar que el archivo descargado se reproduce localmente. Para validar purga a cinco días, usar un objeto de prueba y comprobar su desaparición real en Storage después del plazo; no acortar el TTL de videos de clientes reales.
8. Probar una compra de repuesto de prueba y verificar que el stock reservado se confirma con el pago o se libera cuando falla/expira. No realizar estas pruebas sobre inventario o pagos reales.

## 4. Respaldo y versionado

El código vive en el repositorio Git del proyecto. Para un respaldo local, desde `/home/ubuntu/donsordo`:

```bash
git status --short --branch
git diff --check
git diff > ../calefonsordo-cambios.patch
git bundle create ../calefonsordo-respaldo.bundle --all
```

Conservar el `.bundle` y el parche en almacenamiento privado cifrado. El parche contiene código fuente, no sustituye los secretos, la base de datos ni los objetos de Storage. Nunca añadir `.env`, keystores, tokens ni datos personales de clientes al commit.

Flujo Git básico después de revisar y probar los cambios:

```bash
git fetch origin
git status --short --branch
git add TODO.md plan.md package.json pnpm-lock.yaml server scripts docs
git diff --cached --check
git commit -m "Finaliza migración de pagos Mercado Pago"
git push origin main
```

Revisar cuidadosamente el `git add`: en el estado presente hay archivos eliminados, modificados y nuevos pendientes. El comando no se ha ejecutado y no se ha creado checkpoint. Guardar APK firmado, si se construye en el futuro, junto al bundle de respaldo en almacenamiento privado con fecha y versión; el APK firmado y el keystore deben guardarse por separado. Perder el keystore impide actualizar instalaciones firmadas con esa clave.

## 5. Lista antes de usar con clientes reales

- [ ] Resolver las referencias `webpayTransaction` y completar la migración para que no queden rutas, textos o dependencias Webpay.
- [ ] `pnpm run build`, `pnpm run test:rules` y `git diff --check` terminan correctamente tras la migración.
- [ ] Configurar credenciales productivas de Mercado Pago en secretos del backend y probar webhook firmado desde una URL HTTPS pública. La compilación de este momento no acredita un pago funcional.
- [ ] Confirmar la URL y política de Storage, permisos privados y borrado físico efectivo al quinto día; probar descarga antes del vencimiento.
- [ ] Revisar en teléfono/tablet: interfaz sin audio, contraste, controles grandes y mensajes visuales de error/estado.
- [ ] Confirmar que técnico y cliente descargan o conservan sus videos antes de que venza el plazo. La regla anterior establece que la descarga local es la copia que conserva el usuario.
- [ ] No presentar la constancia de Mercado Pago como boleta SII. El modelo acordado no automatiza boletas ni retiros bancarios.
- [ ] Si se exige instalación Android, desarrollar/recibir el proyecto nativo separado, integrar el SDK que corresponda, configurar firma, compilar APK y probar en dispositivos reales. El repositorio actual solo entrega la PWA/SaaS.
- [ ] Crear backup cifrado, revisar archivos incluidos y guardar el commit remoto antes de invitar clientes.
