'use strict';

// ============================================================
// sw.js — C: cache del shell para abrir sin internet
// ============================================================

// Si cambias archivos, sube la versión (v4, v5...) para renovar el cache.
const CACHE = 'pwa-camara-instalable-v3';

// C1. Archivos mínimos para abrir la app sin red.
const ARCHIVOS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// C1. INSTALL: guarda los archivos y activa el SW de inmediato.
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return cache.addAll(ARCHIVOS);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

// C2. ACTIVATE: borra caches viejos y toma el control de las pestañas.
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (nombres) {
        return Promise.all(nombres.map(function (nombre) {
          if (nombre !== CACHE) {
            return caches.delete(nombre);
          }
        }));
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

// C3. FETCH: cache-first. Si no está guardado, va a la red.
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (guardada) {
      return guardada || fetch(event.request);
    })
  );
});
