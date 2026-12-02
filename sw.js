'use strict';

const CACHE = 'pwa-camara-instalable-v4';

const ARCHIVOS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Guarda los archivos de la app.
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ARCHIVOS);
    })
  );
});

// Cache first: si está guardado, responde desde el cache.
self.addEventListener('fetch', function (event) {
  event.respondWith(
    caches.match(event.request, { cacheName: CACHE }).then(function (guardada) {
      return guardada || fetch(event.request);
    })
  );
});
