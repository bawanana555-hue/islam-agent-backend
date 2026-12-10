// Service Worker — Islam Agent Épistémique (TOSSARA) — VERSION 2
const CACHE_NAME = 'tossara-backend-v1';
const APP_ROOT = new URL('./', self.location.href);

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './app.js',
  './db.js',
  './rag_engine.js',
  './islam_data.json',
  './biblio_publique.json',
  './icon-192.png',
  './icon-512.png'
].map(path => new URL(path, APP_ROOT).toString());

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(ASSETS_TO_CACHE.map(async url => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await cache.put(url, response);
      } catch (error) {
        console.warn('[SW v2] Ressource non mise en cache :', url, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(key => key.startsWith('tossara-backend-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(APP_ROOT.pathname)) return;

  // Pour la page principale (barre d'adresse) et les fichiers JSON : Réseau d'abord, puis Cache si hors-ligne
  if (request.mode === 'navigate' || url.pathname.endsWith('.json')) {
    event.respondWith((async () => {
      try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return (await caches.match(new URL('index.html', APP_ROOT).toString())) || Response.error();
        }
        return Response.error();
      }
    })());
    return;
  }

  // Pour les autres fichiers (JS, icônes) : Cache d'abord, puis Réseau
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    return await fetch(request);
  })());
});
