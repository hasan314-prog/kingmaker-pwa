/*____________________________________________
Project KingMaker - Service Worker
Robust Offline-First (Production Ready Lite)
____________________________________________*/

const CACHE_VERSION = 'v2';
const CACHE_NAME = `kingmaker-${CACHE_VERSION}`;

// Core files required for app shell
const CORE_ASSETS = [
    './',
    './project_reforge.html',
    './offline.html',
    './manifest.json',
    './icon-192.png',
    './icon-512.png'
];

/* INSTALL - Pre-cache core assets */
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                return cache.addAll(
                    CORE_ASSETS.map(url => new Request(url, { cache: 'reload' }))
                );
            })
            .then(() => self.skipWaiting())
            .catch(err => console.error('[SW] Install Failed:', err))
    );
});

/* ACTIVATE - Clean old caches */
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys
                    .filter(key => key !== CACHE_NAME)
                    .map(key => {
                        console.log('[SW] Deleting old cache:', key);
                        return caches.delete(key);
                    })
            );
        }).then(() => self.clients.claim())
    );
});

/* FETCH - Smart caching strategies */
self.addEventListener('fetch', event => {

    const request = event.request;

    // Only GET requests
    if (request.method !== 'GET') return;

    // Handle navigation (HTML pages)
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then(response => {
                    return response;
                })
                .catch(() => {
                    return caches.match('./project_reforge.html') ||
                           caches.match('./offline.html');
                })
        );
        return;
    }

    // Static assets → Cache First
    event.respondWith(
        caches.match(request).then(cached => {

            if (cached) {
                return cached;
            }

            return fetch(request)
                .then(response => {

                    // Validate response
                    if (!response || response.status !== 200) {
                        return response;
                    }

                    // Avoid caching API calls or chrome-extension etc.
                    if (request.url.includes('/api/')) {
                        return response;
                    }

                    // Clone and store
                    const responseClone = response.clone();

                    // Only cache valid HTTP/HTTPS requests
                    if (
                        request.url.startsWith('http') &&
                        !request.url.includes('chrome-extension') &&
                        !request.url.includes('devtools')
                    ) {
                        caches.open(CACHE_NAME).then(cache => {
                            cache.put(request, responseClone);
                        });
                    }

                    return response;
                })
                .catch(() => {
                    // Fallback for failed requests
                    if (request.destination === 'image') {
                        return caches.match('./icon-192.png');
                    }

                    return caches.match('./offline.html');
                });
        })
    );
}); 