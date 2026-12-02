'use strict';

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

// Estado
let eventoInstalacion = null;
let streamActual = null;
let modoCamara = 'environment';

function mostrarEstado(texto) {
  estado.textContent = texto;
}

// Apaga la cámara y libera el sensor.
function detenerCamara() {
  if (streamActual) {
    streamActual.getTracks().forEach(function (track) {
      track.stop();
    });
    streamActual = null;
  }

  visor.srcObject = null;
}

// Instalación
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  eventoInstalacion = event;
  btnInstalar.hidden = false;
});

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

// En iPhone/iPad no existe beforeinstallprompt: se muestra la guía manual.
function verificarIOS() {
  const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const instalada = window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;

  if (esIOS && !instalada) {
    document.getElementById('instrucciones-ios').hidden = false;
  }
}

// Cámara
function iniciarCamara(modo) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    mostrarEstado('La cámara necesita HTTPS. Abre la app desde GitHub Pages.');
    return;
  }

  detenerCamara();
  mostrarEstado('Preparando cámara...');

  // Bloqueo los botones mientras se pide la cámara.
  btnPreparar.disabled = true;
  btnAlternar.disabled = true;
  btnApagar.disabled = true;

  btnAlternar.textContent = modo === 'environment'
    ? 'Cámara frontal'
    : 'Cámara trasera';

  navigator.mediaDevices.getUserMedia({
    video: { facingMode: modo },
    audio: false
  })
    .then(function (stream) {
      streamActual = stream;
      visor.srcObject = stream;

      mostrarEstado('Cámara activa (' +
        (modo === 'environment' ? 'Trasera' : 'Frontal') + ')');

      btnAlternar.disabled = false;
      btnApagar.disabled = false;
    })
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

btnPreparar.addEventListener('click', function () {
  lenteSolicitado.textContent = modoCamara === 'environment' ? 'trasera' : 'frontal';
  avisoPermiso.hidden = false;
});

btnCancelar.addEventListener('click', function () {
  avisoPermiso.hidden = true;
  mostrarEstado('Solicitud cancelada. La cámara sigue apagada.');
});

btnConfirmar.addEventListener('click', function () {
  avisoPermiso.hidden = true;
  iniciarCamara(modoCamara);
});

btnAlternar.addEventListener('click', function () {
  modoCamara = modoCamara === 'environment' ? 'user' : 'environment';
  iniciarCamara(modoCamara);
});

btnApagar.addEventListener('click', function () {
  detenerCamara();
  mostrarEstado('Cámara apagada. El sensor se ha liberado.');
  btnPreparar.disabled = false;
  btnAlternar.disabled = true;
  btnApagar.disabled = true;
});

// Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .catch(function (error) {
      console.error('No se pudo registrar el Service Worker:', error);
    });
}

verificarIOS();
