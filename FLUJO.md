# Guía de estudio — Inspección Visual PWA

> Versión simplificada del proyecto. En el código, cada bloque está marcado con
> **A** (instalar), **B** (cámara) o **C** (cache). La idea es que puedas
> defenderlo sin memorizar código que la práctica no pide.
>
> Si alguna vez necesitas la guía larga anterior, sigue en el historial de Git.

---

## 0. La idea en dos frases

La app se instala en la pantalla de inicio como una aplicación nativa
(`manifest.json` + Service Worker + HTTPS) y solo enciende la cámara cuando el
usuario entiende para qué y acepta (pre-permiso).

El navegador decide si se puede instalar. El usuario decide si se enciende la
cámara. El Service Worker guarda los archivos para abrir sin internet.

---

## 1. Archivos del proyecto

| Archivo | Qué hace |
| --- | --- |
| `index.html` | La interfaz: botón de instalar, aviso de permiso, video y botones de cámara. |
| `styles.css` | Solo presentación. No tiene lógica. |
| `app.js` | Instalación (A) y cámara (B). |
| `sw.js` | Cache del shell (C). |
| `manifest.json` | Identidad de la app: nombre, colores, `standalone` e iconos. |
| `icons/icon-192.png` | Icono de 192x192 píxeles exactos. |
| `icons/icon-512.png` | Icono de 512x512 píxeles exactos. |

---

## 2. Flujo A — Instalar la app

### A1. `index.html`: los requisitos

En el `<head>` están las tres etiquetas importantes:

```html
<link rel="manifest" href="./manifest.json">
<meta name="theme-color" content="#0f172a">
<link rel="apple-touch-icon" href="./icons/icon-192.png">
```

En `manifest.json`:

| Propiedad | Para qué |
| --- | --- |
| `name` / `short_name` | Nombre completo y nombre corto. |
| `start_url: "./index.html"` | Página que abre la app instalada. |
| `scope: "./"` | Páginas que pertenecen a la app. |
| `display: "standalone"` | Se abre sin barra del navegador. |
| `background_color` | Color de fondo mientras carga. |
| `theme_color` | Color de la barra del sistema. |
| `orientation: "portrait"` | Solo vertical. |
| `icons` | Los PNG de 192x192 y 512x512. |

Todas las rutas usan `./` para que funcionen en el subdirectorio de GitHub
Pages.

**Para defender:** el manifest no instala por sí solo. Solo le dice al
navegador cómo se llama la app, cómo se ve y qué iconos usar.

### A2. `app.js` + `sw.js`: el Service Worker

`app.js` registra `./sw.js`:

```js
navigator.serviceWorker.register('./sw.js')
```

Sin Service Worker, el navegador no considera la app instalable. El SW guarda
el shell para que abra sin internet (flujo C).

### A3. `beforeinstallprompt`

Cuando Chrome, Edge o Android confirman que la app cumple los requisitos,
disparan este evento. El código:

1. Hace `event.preventDefault()` para que no salga el banner automático.
2. Guarda el evento en `eventoInstalacion`.
3. Muestra el botón `#btn-instalar`.

**Importante:** en iOS/Safari este evento **no existe**. Por eso el botón sigue
oculto y se muestra la guía de A5.

### A4. Click en «Instalar App»

El click llama a `evento.prompt()`, que abre el diálogo nativo. Después se lee
`evento.userChoice` con `.then()`:

- `accepted`: el usuario aceptó.
- `dismissed`: el usuario canceló.

En los dos casos se oculta el botón.

**¿Por qué se oculta también al cancelar?** Porque el evento es de un solo uso.
Si se guardara y se volviera a llamar `prompt()`, fallaría. Si el usuario quiere
reintentar, puede usar el icono de instalación del navegador.

### A5. iPhone / iPad

`verificarIOS()` detecta iOS y comprueba si la app ya está instalada:

- `window.navigator.standalone === true`
- o `matchMedia('(display-mode: standalone)').matches`

Si es iOS y **no** está instalada, muestra `#instrucciones-ios`:

> Pulsa **Compartir** → **Agregar a inicio**.

En iOS no se puede disparar la instalación por JavaScript. Es manual.

**Para defender:** `beforeinstallprompt` es de Chromium. Safari nunca lo
dispara, por eso hay dos caminos: botón automático en Android/Chrome y guía
manual en iPhone.

---

## 3. Flujo B — Cámara

### B1. Mostrar el aviso (pre-permiso)

El botón `#btn-preparar-camara` **no enciende la cámara**. Solo muestra
`#aviso-permiso`, que explica:

- para qué se usa la cámara,
- que la vista es local,
- que ninguna imagen se envía a un servidor.

También actualiza `#lente-solicitado` con «trasera» o «frontal».

**Para defender:** este es el permiso consciente. El usuario entiende antes de
que el navegador le muestre su diálogo nativo.

### B2. Cancelar

Oculta el aviso y no toca el hardware. El sensor sigue apagado.

### B3. Confirmar

Oculta el aviso y llama a `iniciarCamara(modoCamara)`. Recién aquí el navegador
muestra su diálogo nativo de permiso.

**Para defender:** el primer clic es del usuario en nuestra interfaz; el segundo
es el permiso del navegador. Así el usuario no se lleva la sorpresa y no pulsa
«Bloquear» por desconfianza.

### B4. `iniciarCamara()`

La función hace esto, en orden:

1. Comprueba que exista `navigator.mediaDevices.getUserMedia`. Si no, avisa que
   hace falta HTTPS.
2. Llama a `detenerCamara()` para apagar cualquier stream anterior.
3. Deshabilita los tres botones mientras el navegador responde.
4. Actualiza el texto del botón «Alternar» con la lente contraria.
5. Pide el stream con:

```js
{
  video: { facingMode: modo }, // 'environment' o 'user'
  audio: false                 // solo video, sin micrófono
}
```

### B5. Éxito

En el `.then()`:

- guarda el stream en `streamActual`,
- lo conecta al video con `visor.srcObject = stream`,
- oculta el cartel de «vista previa» con la clase `activa`,
- si es frontal, agrega la clase `frontal` (efecto espejo),
- actualiza el mensaje de estado,
- habilita los botones «Alternar» y «Apagar».

El video tiene tres atributos obligatorios:

```html
<video id="visor-camara" autoplay playsinline muted></video>
```

- `autoplay`: empieza solo.
- `playsinline`: en iOS no abre el reproductor a pantalla completa.
- `muted`: permite la reproducción automática.

### B6. Errores

En el `.catch()`:

- `NotAllowedError`: el usuario bloqueó el permiso.
- `NotFoundError`: no existe esa lente.
- cualquier otro: se muestra `error.message`.

Además, se vuelven a habilitar «Solicitar acceso» y «Alternar» para reintentar o
probar la otra lente.

**Para defender:** la práctica pide diferenciar `NotAllowedError` y
`NotFoundError`. Por eso solo esos dos tienen mensaje propio.

### B7. Alternar cámara

El botón invierte `modoCamara`:

```js
modoCamara = modoCamara === 'environment' ? 'user' : 'environment';
```

y vuelve a llamar a `iniciarCamara()`. Antes de pedir la nueva lente,
`detenerCamara()` hace `track.stop()` de la anterior. En un móvil no se pueden
tener las dos cámaras abiertas a la vez.

### B8. Apagar

El botón llama a `detenerCamara()`:

1. Recorre todos los tracks con `getTracks()`.
2. Ejecuta `track.stop()` en cada uno: eso libera el sensor y apaga el
   indicador de la cámara.
3. Pone `visor.srcObject = null`.
4. Quita las clases `activa` y `frontal`.
5. Actualiza el estado y deja solo «Solicitar acceso» habilitado.

**Para defender:** `srcObject = null` solo desconecta el video; **no apaga la
cámara**. Lo que apaga el hardware es `track.stop()`.

---

## 4. Flujo C — Cache (`sw.js`)

### C1. `install`

Abre el cache `pwa-camara-instalable-v2` y guarda con `cache.addAll()`:

- `./`
- `./index.html`
- `./styles.css`
- `./app.js`
- `./manifest.json`
- `./icons/icon-192.png`
- `./icons/icon-512.png`

Al terminar, `self.skipWaiting()` activa el SW de inmediato.

### C2. `activate`

Borra los caches cuyo nombre no sea el actual y luego `clients.claim()` para
tomar el control de las pestañas abiertas.

**Para defender:** el nombre del cache es la versión. Si publicas cambios,
cambia `v2` por `v3`; al activarse, se borra el cache viejo.

### C3. `fetch`

Estrategia **cache-first**:

1. Busca el archivo en el cache.
2. Si está, lo devuelve (rápido y funciona sin internet).
3. Si no está, lo pide a la red con `fetch()`.

Solo se atienden peticiones `GET`.

---

## 5. Conceptos que debes dominar

**HTTPS:** la cámara y los Service Workers solo funcionan en HTTPS o
`localhost`. GitHub Pages da HTTPS.

**Pre-permiso:** aviso propio antes del diálogo nativo. Evita que el usuario
bloquee el permiso para siempre por desconfianza.

**`track.stop()`:** libera el hardware. Sin esto, la cámara sigue encendida
aunque el video se vea vacío.

**`facingMode`:** `environment` = trasera, `user` = frontal.

**`display: standalone`:** la app instalada se abre sin barra del navegador.

**Cache-first:** primero el cache, luego la red. Es lo que permite abrir sin
internet.

**Botones deshabilitados durante la petición:** evitan que se pidan dos
cámaras a la vez. Por eso esta versión no necesita un token de control.

---

## 6. Preguntas rápidas para la defensa

**¿Por qué el botón de instalar está oculto?**
Porque no todos los navegadores permiten instalar por JavaScript. Se muestra
solo cuando llega `beforeinstallprompt`.

**¿Qué pasa en iPhone?**
Safari no dispara `beforeinstallprompt`. Se detecta iOS y se muestra la guía
manual: Compartir → Agregar a inicio.

**¿Por qué el aviso antes de pedir la cámara?**
Para explicar el uso y evitar que el usuario bloquee el permiso nativo por
sorpresa. Si lo bloquea, JavaScript ya no puede volver a mostrar el diálogo.

**¿Qué diferencia hay entre `NotAllowedError` y `NotFoundError`?**
`NotAllowedError` es permiso denegado; `NotFoundError` es que no existe esa
lente.

**¿Por qué `playsinline`?**
Porque sin él, iOS abre el video a pantalla completa y oculta los botones.

**¿Por qué se detiene la cámara antes de alternar?**
Porque el móvil no permite abrir la frontal mientras la trasera sigue activa.
`track.stop()` libera el sensor antes de pedir la otra lente.

**¿Qué pasa si el usuario cancela la instalación?**
Se oculta el botón porque el evento es de un solo uso. El navegador puede
volver a ofrecer la instalación más tarde.

**¿Qué pasa si cambio un archivo y no cambio la versión del cache?**
El SW puede seguir sirviendo el archivo viejo. Hay que cambiar `v2` por `v3`.

---

## 7. Pruebas antes de clase

1. **DevTools → Application → Manifest:** sin errores; iconos 192 y 512.
2. **Application → Service Workers:** el SW está activado.
3. **Application → Cache Storage:** están los 7 archivos.
4. **Network → Offline + recargar:** la app abre desde el cache.
5. **Móvil:** instalar, abrir en standalone, probar el aviso, aceptar el
   permiso, alternar trasera/frontal y apagar.
6. **iPhone:** verificar que aparece la guía de instalación y que el video no
   se abre a pantalla completa.

---

## 8. Notas para iPhone

- No existe `beforeinstallprompt`; la instalación es manual.
- `apple-touch-icon` apunta a `./icons/icon-192.png`.
- El video debe tener `autoplay playsinline muted`.
- Safari y la PWA instalada no comparten permisos: puede volver a pedir la
  cámara al abrirla desde el icono.
- Antes de cambiar de lente, `track.stop()` debe ejecutarse. Si el sensor sigue
  ocupado, iOS puede rechazar la nueva petición con `NotReadableError`.
- Prueba real: abrir el enlace en Safari, instalar, abrir desde el icono y
  alternar las cámaras.

---

## 9. Guion de 30 segundos

> «Es una PWA instalable: tiene manifest, Service Worker y HTTPS. El navegador
> avisa cuando se puede instalar y yo guardo ese evento para dispararlo con un
> botón; en iPhone muestro la guía manual. Para la cámara hay un aviso propio
> antes del permiso nativo. Cuando el usuario acepta, pido el stream con
> `getUserMedia`, lo conecto al video y puedo alternar entre trasera y frontal.
> Antes de cada cambio detengo los tracks con `track.stop()` para liberar el
> sensor. El Service Worker guarda el shell para que la app abra sin internet.»
