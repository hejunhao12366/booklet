/* 有招 offline cache (V8.2): cache-first for app files so reopening is
   instant like a native app; cache name bumps every release. */
const CACHE = 'youzhao-v87';
const FILES = [
  './', 'index.html', 'style.css?v=87', 'app.js?v=87',
  'data.json', 'english.json', 'exams.json', 'manifest.webmanifest',
  'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css',
  'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js',
  'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const ours = url.origin === location.origin &&
    /\/booklet\/(index\.html|style\.css|app\.js|data\.json|english\.json|exams\.json|manifest\.webmanifest)?$/.test(url.pathname);
  const katex = url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/katex@');
  if (url.searchParams.has('fresh')) return; /* update check: always network */
  if (!ours && !katex) return;
  if (e.request.mode === 'navigate') {
    /* page itself: network first so new versions land, cache fallback offline */
    e.respondWith(fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put('index.html', copy));
      return r;
    }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: false }).then(hit => {
    const net = fetch(e.request).then(r => {
      if (r && (r.ok || r.type === 'opaque')) {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
