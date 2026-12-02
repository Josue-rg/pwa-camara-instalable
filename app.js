'use strict';

/* PASO 1 — La página ya cargó.
   El navegador leyó index.html y ejecuta app.js. Aquí se buscan los
   elementos, se crea el estado y se preparan las funciones auxiliares.
   Todavía no se instala ni se enciende nada. */

// Elementos de la página
const btnInstalar = document.getElementById('btn-instalar');
const btnPreparar = document.getElementById('btn-preparar-camara');
const btnAlternar = document.getElementById('btn-alternar-camara');
const btnApagar = document.getElementById('btn-apagar-camara');
const btnConfirmar = document.getElementById('btn-confirmar-permiso');
const btnCancelar = document.getElementById('btn-cancelar-permiso');
const avisoPermiso = document.getElementById('aviso-permiso');
const lenteSolicitado = document.getElementById('lente-solicitado');
const visor = document.getElementById('visor-camara');
const estado = document.getElementById('estado');

// Estado que cambia mientras se usa la app.
let eventoInstalacion = null;
let streamActual = null;
let modoCamara = 'environment';

// Muestra un mensaje en #estado.
function mostrarEstado(texto) {
  estado.textContent = texto;
}

// Detiene la cámara y libera el sensor. Se usa al cambiar y al apagar.
function detenerCamara() {
  if (streamActual) {
    streamActual.getTracks().forEach(function (track) {
      track.stop();
    });
    streamActual = null;
  }

  visor.srcObject = null;
}

/* PASO 2 — Se registra el Service Worker.
   sw.js guarda los archivos para abrir sin internet. Sin Service
   Worker, el navegador no considera la app instalable. */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .catch(function (error) {
      console.error('No se pudo registrar el Service Worker:', error);
    });
}

/* PASO 3 — Se revisa si es iPhone/iPad.
   Safari no dispara beforeinstallprompt. Si es iOS y la app no está
   instalada, se muestra la guía manual "Compartir → Agregar a inicio". */
function verificarIOS() {
  const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const instalada = window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;

  if (esIOS && !instalada) {
    document.getElementById('instrucciones-ios').hidden = false;
  }
}

verificarIOS();

/* PASO 4 — El navegador avisa que la app se puede instalar.
   Solo ocurre en Chrome, Edge o Android. Se guarda el evento y se
   muestra el botón #btn-instalar. */
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  eventoInstalacion = event;
  btnInstalar.hidden = false;
});

/* PASO 5 — El usuario instala.
   Al pulsar el botón se abre el diálogo nativo. userChoice dice si
   aceptó o canceló; en ambos casos el botón se oculta. */
btnInstalar.addEventListener('click', function () {
  eventoInstalacion.prompt();

  eventoInstalacion.userChoice
    .then(function (resultado) {
      btnInstalar.hidden = true;

      if (resultado.outcome === 'accepted') {
        mostrarEstado('Aplicación instalada. Ábrela desde la pantalla de inicio.');
      }
    })
    .catch(function () {
      btnInstalar.hidden = true;
      mostrarEstado('No se pudo iniciar la instalación.');
    });
});

/* PASO 6 — El usuario pide la cámara.
   "Solicitar acceso" solo muestra el aviso #aviso-permiso y actualiza
   la lente que se va a usar. El hardware todavía no se toca.
   "Cancelar" oculta el aviso y deja la cámara apagada. */
btnPreparar.addEventListener('click', function () {
  lenteSolicitado.textContent = modoCamara === 'environment' ? 'trasera' : 'frontal';
  avisoPermiso.hidden = false;
});

btnCancelar.addEventListener('click', function () {
  avisoPermiso.hidden = true;
  mostrarEstado('Solicitud cancelada. La cámara sigue apagada.');
});

/* PASO 7 — La función que pide la cámara.
   iniciarCamara() hace:
   7.1 comprueba que exista la API de cámara (HTTPS),
   7.2 detiene cualquier cámara anterior,
   7.3 bloquea los botones mientras el navegador responde,
   7.4 llama a getUserMedia() con la lente elegida. */
function iniciarCamara(modo) {
  // 7.1: sin HTTPS no existe la API de cámara.
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    mostrarEstado('La cámara necesita HTTPS. Abre la app desde GitHub Pages.');
    return;
  }

  // 7.2: apaga cualquier cámara anterior.
  detenerCamara();
  mostrarEstado('Preparando cámara...');

  // 7.3: bloquea los botones mientras responde el navegador.
  btnPreparar.disabled = true;
  btnAlternar.disabled = true;
  btnApagar.disabled = true;

  btnAlternar.textContent = modo === 'environment'
    ? 'Cámara frontal'
    : 'Cámara trasera';

  // 7.4: aquí el navegador pide permiso y entrega el stream.
  navigator.mediaDevices.getUserMedia({
    video: { facingMode: modo },
    audio: false
  })
    /* PASO 8 — El usuario aceptó el permiso.
       Llega el stream, se conecta al video y se habilitan los botones
       "Alternar" y "Apagar". */
    .then(function (stream) {
      streamActual = stream;
      visor.srcObject = stream;

      mostrarEstado('Cámara activa (' +
        (modo === 'environment' ? 'Trasera' : 'Frontal') + ')');

      btnAlternar.disabled = false;
      btnApagar.disabled = false;
    })
    /* PASO 9 — El usuario bloqueó o algo falló.
       Se muestra el motivo y se vuelve a habilitar "Solicitar acceso"
       para reintentar. */
    .catch(function (error) {
      if (error.name === 'NotAllowedError') {
        mostrarEstado('Permiso denegado. Habilita la cámara en los ajustes del navegador.');
      } else if (error.name === 'NotFoundError') {
        mostrarEstado('No se encontró esa cámara. Prueba con la otra lente.');
      } else {
        mostrarEstado('Error al acceder a la cámara: ' + error.message);
      }

      btnPreparar.disabled = false;
    });
}

// El usuario confirma: se oculta el aviso y se ejecuta el paso 7.
btnConfirmar.addEventListener('click', function () {
  avisoPermiso.hidden = true;
  iniciarCamara(modoCamara);
});

/* PASO 10 — El usuario cambia de lente.
   Se invierte environment/user y se vuelve a llamar a iniciarCamara().
   Antes de pedir la nueva lente, detenerCamara() hace track.stop(). */
btnAlternar.addEventListener('click', function () {
  modoCamara = modoCamara === 'environment' ? 'user' : 'environment';
  iniciarCamara(modoCamara);
});

/* PASO 11 — El usuario apaga la cámara.
   detenerCamara() hace track.stop() en todos los tracks, desconecta
   el video y deja solo "Solicitar acceso" habilitado. */
btnApagar.addEventListener('click', function () {
  detenerCamara();
  mostrarEstado('Cámara apagada. El sensor se ha liberado.');
  btnPreparar.disabled = false;
  btnAlternar.disabled = true;
  btnApagar.disabled = true;
});

// El paso 12 (cache en la próxima carga) está en sw.js.
