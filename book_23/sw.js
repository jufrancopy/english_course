const CACHE_NAME = 'alc-book23-offline-v1';

const CORE_ASSETS = [
    './',
    './index.html',
    './city_map.png',
    './manifest.json'
];

// Install: cache core local files immediately
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(CORE_ASSETS).catch(() => {});
        })
    );
    self.skipWaiting();
});

// Activate: clean up old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
            )
        )
    );
    self.clients.claim();
});

// Fetch: Cache-First for audio/images/CDN, Network-First with Cache fallback for HTML
self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // Skip live Google Translate TTS stream (fallback uses local speechSynthesis offline)
    if (url.hostname === 'translate.google.com') return;

    // Navigation / HTML: try network first (so updates arrive when online), fallback to cache offline
    if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/book_23/')) {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.status === 200) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
                    }
                    return res;
                })
                .catch(() => caches.match(req).then((m) => m || caches.match('./index.html')))
        );
        return;
    }

    // Audio MP3s, images, manifest, and CDN assets (Tailwind, FontAwesome, Fonts): Cache-First
    event.respondWith(
        caches.match(req).then((cached) => {
            if (cached) return cached;
            return fetch(req).then((res) => {
                if (res && (res.status === 200 || res.type === 'opaque')) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(req, copy));
                }
                return res;
            }).catch(() => cached);
        })
    );
});
