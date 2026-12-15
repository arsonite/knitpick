// Network first with the cache as fallback: the app opens offline, and an online start never shows an old build
const CACHE = 'knitpick-shell';
const FILES = 'knitpick-files';
const WHO = 'knitpick-who';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Who is logged in (answered by homepie's nginx). Offline it is the last one that was seen, and the pictures of anybody
// else are deleted, so a shared device never keeps them for the next user
const WHO_URL = '/_homepie/me';
const fetchUser = () =>
    fetch(WHO_URL, { cache: 'no-store', redirect: 'error' })
        .then((response) => (response.status === 404 ? { user_id: 'dev' } : response.ok ? response.json() : Promise.reject(new Error('no identity'))))
        .then((who) => caches.open(WHO).then((cache) => cache.put(WHO_URL, new Response(JSON.stringify(who))).then(() => who.user_id)))
        .catch(() =>
            caches
                .open(WHO)
                .then((cache) => cache.match(WHO_URL))
                .then((hit) => (hit ? hit.json().then((who) => who.user_id) : null)),
        );

// A grid asks for many pictures at once, they share one answer
let asked = { at: 0, user: null };
const currentUser = () => {
    if (Date.now() - asked.at > 15_000) {
        asked = { at: Date.now(), user: fetchUser() };
    }
    return asked.user;
};

// The server names a picture by its content and serves it as immutable, so one that was seen is never asked for again.
// Only for the user it was seen by: the server answers 404 to anybody else, a cache must not answer instead
const cacheFirst = (request) =>
    currentUser().then((user) => {
        if (!user) {
            return fetch(request);
        }
        const name = `${FILES}-${user}`;
        return caches
            .keys()
            .then((names) => Promise.all(names.filter((other) => other.startsWith(`${FILES}-`) && other !== name).map((other) => caches.delete(other))))
            .then(() => caches.open(name))
            .then((cache) =>
                cache.match(request).then(
                    (hit) =>
                        hit ??
                        fetch(request).then((response) => {
                            if (response.ok) {
                                cache.put(request, response.clone());
                            }
                            return response;
                        }),
                ),
            );
    });

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) {
        return;
    }
    if (url.pathname.includes('/hsdb/rawfiles/')) {
        event.respondWith(cacheFirst(request));
        return;
    }
    // The data and the identity are never served from the cache, an old wardrobe would look like the real one
    if (url.pathname.includes('/hsdb/') || url.pathname.startsWith('/_homepie/')) {
        return;
    }
    event.respondWith(
        fetch(request)
            .then((response) => {
                if (response.ok && !response.redirected) {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request).then((hit) => hit ?? caches.match(self.registration.scope))),
    );
});
