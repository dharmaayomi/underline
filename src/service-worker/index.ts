import { immutable, assets } from '$app/manifest';
import { dev, version } from '$app/env';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `underline-${version}`;
// manifest paths are relative to the base path; resolve against the SW scope to get absolute pathnames
const ASSETS = [...immutable, ...assets].map((f) => new URL(f.path, sw.registration.scope).pathname);

sw.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => sw.skipWaiting()));
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	// in dev, caching Vite's module requests can mix old and new Svelte runtimes (pages stack on navigation)
	if (dev || req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== sw.location.origin || url.pathname.startsWith('/api/')) return;

	if (ASSETS.includes(url.pathname)) {
		event.respondWith(caches.match(url.pathname).then((r) => r ?? fetch(req)));
		return;
	}

	// pages & data: network first, fall back to last copy when offline
	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);
			try {
				const res = await fetch(req);
				if (res.ok && res.type === 'basic') cache.put(req, res.clone());
				return res;
			} catch {
				const cached = await cache.match(req);
				if (cached) return cached;
				if (req.mode === 'navigate') {
					const offline = await cache.match('/offline.html');
					if (offline) return offline;
				}
				return new Response('Offline', { status: 503 });
			}
		})()
	);
});
