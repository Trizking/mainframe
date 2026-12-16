// sw.js — lets the web version open with no internet (after one visit).
// Always tries the internet first so updates arrive; falls back to the saved copy.
const CACHE = 'mainframe-v11';

// On install, save the game page plus every file it links to (scripts, styles, icons).
async function saveGameFiles() {
  const cache = await caches.open(CACHE);
  const res = await fetch('./', { cache: 'no-cache' });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put('./', res);
  const links = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all(
    [...new Set(links)].map((url) =>
      fetch(url).then((r) => (r.ok ? cache.put(url, r) : null)).catch(() => null),
    ),
  );
}

self.addEventListener('install', (e) => {
  e.waitUntil(saveGameFiles().catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req, { ignoreSearch: true, ignoreVary: true });
        if (hit) return hit;
        // Opening the game itself (e.g. from the home screen) with no internet.
        if (req.mode === 'navigate') return (await caches.match('./')) || Response.error();
        return Response.error();
      }),
  );
});
