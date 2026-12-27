const MEDIA_CACHE = 'hsr-studio-media-v1';
const APP_CACHE = 'hsr-studio-app-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function isMediaOrFont(url) {
  return (
    url.hostname.includes('raw.githubusercontent.com') ||
    url.hostname.includes('static.wikia.nocookie.net') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.pathname.startsWith('/assets/') ||
    /\.(png|jpg|jpeg|webp|woff2|ttf)$/i.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Cache-First for images & fonts (instant local browser cache)
  if (isMediaOrFont(url)) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request.url);
        if (cached) return cached;
        try {
          const fetchOpts = url.hostname.includes('static.wikia.nocookie.net')
            ? { mode: 'cors', referrerPolicy: 'no-referrer' }
            : {};
          const resp = await fetch(event.request.url, fetchOpts);
          if (resp && resp.ok) {
            cache.put(event.request.url, resp.clone()).catch(() => {});
          }
          return resp;
        } catch (err) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Network-First with cache fallback for HTML/CSS/JS/assets.json
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(APP_CACHE).then(async (cache) => {
        try {
          const resp = await fetch(event.request);
          if (resp && resp.ok) {
            cache.put(event.request, resp.clone()).catch(() => {});
          }
          return resp;
        } catch (err) {
          const cached = await cache.match(event.request);
          return cached || Response.error();
        }
      })
    );
  }
});
