'use strict';

// ============================================================
// app.js — A: instalar la app | B: encender la cámara
// El cache del shell está en sw.js (C).
// ============================================================

// --- Elementos de la página ---
const btnInstalar = document.getElementById('btn-instalar');
const btnPreparar = document.getElementById('btn-preparar-camara');
const btnAlternar = document.getElementById('btn-alternar-camara');
const btnApagar = document.getElementById('btn-apagar-camara');
const btnConfirmar = document.getElementById('btn-confirmar-permiso');
const btnCancelar = document.getElementById('btn-cancelar-permiso');
const avisoPermiso = document.getElementById('aviso-permiso');
const lenteSolicitado = document.getElementById('lente-solicitado');
const visor = document.getElementById('visor-camara');
const visorContenedor = document.getElementById('visor-contenedor');
const estado = document.getElementById('estado');

// --- Estado ---
let eventoInstalacion = null;   // Evento que el navegador entrega una sola vez.
let streamActual = null;        // Stream de video encendido ahora.
let modoCamara = 'environment'; // 'environment' = trasera | 'user' = frontal.

// Cambia el mensaje de estado que ve el usuario.
function mostrarEstado(texto) {
  estado.textContent = texto;
}

// B8. Apaga el sensor: cada track debe detenerse.
function detenerCamara() {
  if (streamActual) {
    streamActual.getTracks().forEach(function (track) {
      track.stop();
    });
    streamActual = null;
  }

  visor.srcObject = null;
  visorContenedor.classList.remove('activa');
  visorContenedor.classList.remove('frontal');
}

// ============================================================
// A. INSTALACIÓN
// ============================================================

// A3. El navegador avisa que la app cumple los requisitos.
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault(); // Sin banner automático: el usuario decide.
  eventoInstalacion = event;
  btnInstalar.hidden = false;
});

// A4. Click: se abre el diálogo nativo y se oculta el botón.
btnInstalar.addEventListener('click', function () {
  if (!eventoInstalacion) {
    btnInstalar.hidden = true;
    return;
  }

  const evento = eventoInstalacion;
  eventoInstalacion = null; // El evento solo se puede usar una vez.

  evento.prompt(); // Abre el diálogo nativo de instalación.

  evento.userChoice
    .then(function (resultado) {
      btnInstalar.hidden = true;

      if (resultado.outcome === 'accepted') {
        mostrarEstado('Aplicación instalada. Ábrela desde la pantalla de inicio.');
      } else {
        mostrarEstado('Instalación cancelada. Puedes intentarlo desde el menú del navegador.');
      }
    })
    .catch(function () {
      btnInstalar.hidden = true;
      mostrarEstado('No se pudo iniciar la instalación. Inténtalo de nuevo.');
    });
});

// A5. iPhone/iPad no disparan beforeinstallprompt: se muestra la guía manual.
function verificarIOS() {
  const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const instalada = window.navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;

  if (esIOS && !instalada) {
    document.getElementById('instrucciones-ios').hidden = false;
  }
}

// ============================================================
// B. CÁMARA
// ============================================================

// B4. Pide la cámara y la conecta al <video>.
function iniciarCamara(modo) {
  // HTTPS es obligatorio: sin mediaDevices no hay cámara.
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    mostrarEstado('La cámara necesita HTTPS. Abre la app desde GitHub Pages.');
    return;
  }

  detenerCamara();
  mostrarEstado('Preparando cámara...');

  // Mientras el navegador responde, bloqueo los botones.
  // Así no se puede pedir otra cámara al mismo tiempo.
  btnPreparar.disabled = true;
  btnAlternar.disabled = true;
  btnApagar.disabled = true;

  // El botón siempre ofrece la lente contraria a la actual.
  btnAlternar.textContent = modo === 'environment'
    ? 'Usar cámara frontal'
    : 'Usar cámara trasera';

  // B5. Solo video y facingMode elige la lente.
  navigator.mediaDevices.getUserMedia({
    video: { facingMode: modo },
    audio: false
  })
    .then(function (stream) {
      streamActual = stream;
      visor.srcObject = stream;
      visorContenedor.classList.add('activa');
      visorContenedor.classList.toggle('frontal', modo === 'user');

      mostrarEstado('Cámara activa (' +
        (modo === 'environment' ? 'Trasera' : 'Frontal') + ')');

      btnAlternar.disabled = false;
      btnApagar.disabled = false;
    })
    .catch(function (error) {
      // B6. Traduzco los errores principales.
      if (error.name === 'NotAllowedError') {
        mostrarEstado('Permiso denegado. Habilita la cámara en los ajustes del navegador.');
      } else if (error.name === 'NotFoundError') {
        mostrarEstado('No se encontró esa cámara. Prueba con la otra lente.');
      } else {
        mostrarEstado('Error al acceder a la cámara: ' + error.message);
      }

      // Permito reintentar o probar la otra lente.
      btnPreparar.disabled = false;
      btnAlternar.disabled = false;
    });
}

// B1. Primero muestro el aviso propio (pre-permiso).
btnPreparar.addEventListener('click', function () {
  lenteSolicitado.textContent = modoCamara === 'environment' ? 'trasera' : 'frontal';
  avisoPermiso.hidden = false;
});

// B2. Cancelar: no se toca el hardware.
btnCancelar.addEventListener('click', function () {
  avisoPermiso.hidden = true;
  mostrarEstado('Solicitud cancelada. La cámara sigue apagada.');
});

// B3. Confirmar: recién aquí se pide el permiso nativo.
btnConfirmar.addEventListener('click', function () {
  avisoPermiso.hidden = true;
  iniciarCamara(modoCamara);
});

// B7. Alternar lente: cambio el modo y reinicio el stream.
btnAlternar.addEventListener('click', function () {
  modoCamara = modoCamara === 'environment' ? 'user' : 'environment';
  iniciarCamara(modoCamara);
});

// B8. Apagar: libero el sensor y reajusto los botones.
btnApagar.addEventListener('click', function () {
  detenerCamara();
  mostrarEstado('Cámara apagada. El sensor se ha liberado.');
  btnPreparar.disabled = false;
  btnAlternar.disabled = true;
  btnApagar.disabled = true;
});

// ============================================================
// A2. Service Worker (requisito para instalar)
// ============================================================
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(function (registro) {
      console.log('Service Worker registrado en:', registro.scope);
    })
    .catch(function (error) {
      console.error('No se pudo registrar el Service Worker:', error);
    });
}

// A5. Reviso si es iPhone/iPad.
verificarIOS();
