/* Menzil çevrimdışı katmanı. Bu dosya derlemede scripts/sw-plugin.ts ile doldurulur. */
const CACHE = `menzil-${__VERSION__}`;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith('menzil-') && key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Adı özetli dosyalar hiç değişmez: önce önbellek.
  // Sayfa ve veriler: önce ağ (güncel kalsın), bağlantı yoksa önbellek.
  const immutable = url.pathname.includes('/assets/');
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = () => cache.match(request.mode === 'navigate' ? './' : request, { ignoreVary: true });
      if (immutable) return (await cached()) ?? fetch(request);
      try {
        const response = await fetch(request);
        if (response.ok) return response;
        return (await cached()) ?? response;
      } catch (error) {
        const fallback = await cached();
        if (fallback) return fallback;
        throw error;
      }
    })(),
  );
});
