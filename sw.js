'use strict';

// Nombre del cache. Si cambias archivos, sube la versión.
const CACHE = 'pwa-camara-instalable-v4';

// Archivos mínimos para abrir la app sin red.
const ARCHIVOS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

/* PASO 2 (en sw.js) — Se guarda el shell en el cache.
   Cuando se registra el SW, guarda estos archivos para poder abrir la
   app sin internet. */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ARCHIVOS);
    })
  );
});

/* PASO 12 — Se responde desde el cache.
   En cada carga, busca primero en el cache. Si el archivo está, lo
   devuelve; si no, lo pide a la red. */
self.addEventListener('fetch', function (event) {
  event.respondWith(
    caches.match(event.request, { cacheName: CACHE }).then(function (guardada) {
      return guardada || fetch(event.request);
    })
  );
});
