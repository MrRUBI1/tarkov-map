const CACHE = 'tarkov-map-v1';
const ASSETS = [
  './tarkov_map_customs.html',
  './manifest.webmanifest',
  './tamoga_map.png',
  './bereg.png', './epicentr.png', './forest.png', './labirint.png',
  './laboratory.png', './ledokol.png', './lighthouse.png',
  './razvazka.png', './rezerv.png', './terminal.png', './uluci.png', './zavod1.png',
  './icon-192.png', './icon-512.png'
  // при желании добавьте сюда все файлы из metki/
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(resp => {
      // кешируем по мере обращения (иконки metki/, фото и т.д.)
      const copy = resp.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(()=>{});
      return resp;
    }).catch(() => caches.match('./tarkov_map_customs.html')))
  );
});