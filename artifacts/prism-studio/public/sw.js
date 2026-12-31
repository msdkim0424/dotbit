// FiveStudy Kids service worker: after one visit, the nightly session opens with no network.
//
// Pages (navigations): network first, so a new release shows up as soon as there's a connection.
//   If the network is slow or gone, the last copy we saw is used instead.
// Built files in assets/ have a content hash in their name, so they never change: cache first.
// Everything else on our own site (fonts, icons, recordings): served from cache, refreshed in the background.
// Other sites (the sign-in and sync service) are never touched here.

// Cache names keep the old "dotbit-" prefix on purpose: it is internal, and activate() below only clears names
// with that prefix. Bump VERSION to have pages and files fetched fresh once.
const VERSION = "5";
const PAGES = `dotbit-pages-v${VERSION}`;
const FILES = `dotbit-files-v${VERSION}`;
const MAX_FILES = 250;
// Nora's recorded lines (public/voice/). Their names are content hashes, so a saved clip never goes stale.
// Nothing is fetched ahead: a clip is kept once it has been played or fetched for the next puzzle. They get their
// own cache, capped at a few weeks of nights (about 10 MB), so they never push the app's own files out of FILES.
// They keep their own version and survive a VERSION bump. "2" is the voice recorded in December 2026.
const VOICE_VERSION = "2";
const VOICE = `dotbit-voice-v${VOICE_VERSION}`;
const MAX_VOICE = 800;
// The speech model for talking to Nora. src/session/ear.ts puts it here when a grown-up turns talking on, and
// takes it away when they turn it off. This worker leaves all of it alone.
const EAR = "dotbit-ear-v1";
const SLOW_MS = 3500;
// Hosts often send "Vary: Origin". Module scripts and fonts are requested with an Origin header and our
// own warm-up requests without one, so matching must ignore Vary or nothing is ever found offline.
const MATCH = { ignoreVary: true };
const MATCH_PAGE = { ignoreVary: true, ignoreSearch: true };

const scope = new URL(self.registration.scope);
const at = (path) => new URL(path, scope).href;
/** For a page nobody has opened here before. The app's own page shows nothing by itself, so it can stand for any other. */
const SHELL = at("play");

const PRECACHE_PAGES = [at("./"), SHELL];
const PRECACHE_FILES = [
  "manifest.webmanifest",
  "favicon.svg",
  "fivestudy-mark.webp",
  "icon-192.png",
  "apple-touch-icon.png",
  "fonts/gabarito-latin.woff2",
].map(at);

/**
 * Saves a page so it can be opened offline. Replit's static host answers /play with a redirect to /play/, and a
 * browser refuses to open a page from a saved answer that went through a redirect: keep a plain copy instead.
 */
async function savePage(cache, url) {
  const response = await fetch(new Request(url, { cache: "reload" }));
  if (!response.ok) return;
  const { status, statusText, headers } = response;
  await cache.put(url, response.redirected ? new Response(await response.blob(), { status, statusText, headers }) : response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      const files = await caches.open(FILES);
      // One at a time and forgiving: a missing file must not stop the worker from installing.
      await Promise.all([
        ...PRECACHE_PAGES.map((url) => savePage(pages, url).catch(() => {})),
        ...PRECACHE_FILES.map((url) => files.add(url).catch(() => {})),
      ]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PAGES, FILES, VOICE, EAR]);
      for (const name of await caches.keys()) {
        if (name.startsWith("dotbit-") && !keep.has(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

async function trim(cache, max = MAX_FILES) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function clip(request) {
  const cache = await caches.open(VOICE);
  const saved = await cache.match(request, MATCH);
  if (saved) return saved;
  let response;
  try {
    response = await fetch(request);
  } catch {
    // Offline and never played: a plain miss, so the page falls back to the device voice without an error.
    return new Response(null, { status: 504, statusText: "Clip not saved yet" });
  }
  if (response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
    await trim(cache, MAX_VOICE);
  }
  return response;
}

async function page(request) {
  const cache = await caches.open(PAGES);
  const fromNetwork = fetch(request).then(async (response) => {
    if (response.ok && response.type === "basic") await cache.put(request, response.clone());
    return response;
  });
  fromNetwork.catch(() => {});
  const fallback = async () =>
    (await cache.match(request, MATCH_PAGE)) ?? (await cache.match(SHELL, MATCH)) ?? Response.error();

  // Wait for the network, but not forever: on a slow connection the saved copy is better than a blank screen.
  const slow = new Promise((done) => setTimeout(() => done("slow"), SLOW_MS));
  try {
    const first = await Promise.race([fromNetwork, slow]);
    if (first !== "slow") return first;
    const saved = await cache.match(request, MATCH_PAGE);
    return saved ?? (await fromNetwork);
  } catch {
    return fallback();
  }
}

async function file(request, { refresh }) {
  const cache = await caches.open(FILES);
  const saved = await cache.match(request, MATCH);
  const update = fetch(request).then(async (response) => {
    if (response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
      await trim(cache);
    }
    return response;
  });
  if (saved) {
    if (refresh) update.catch(() => {});
    return saved;
  }
  return update;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.href.startsWith(scope.href)) return;
  if (url.pathname.endsWith("/sw.js")) return;
  // The API (sign-in, the family's data) always goes to the network and is never kept.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(page(request));
    return;
  }
  if (url.pathname.includes("/voice/") && url.pathname.endsWith(".mp3")) {
    event.respondWith(clip(request));
    return;
  }
  if (url.pathname.includes("/ear/")) return;
  const hashed = url.pathname.includes("/assets/");
  event.respondWith(file(request, { refresh: !hashed }));
});

// The page lists what it loaded before this worker was in charge, so those files are kept too.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "keep") return;
  event.waitUntil(
    (async () => {
      const files = await caches.open(FILES);
      const pages = await caches.open(PAGES);
      for (const href of data.files ?? []) {
        const url = new URL(href, scope);
        if (url.origin !== scope.origin || url.pathname.endsWith("/sw.js") || url.pathname.includes("/ear/")) continue;
        if (await files.match(url.href, MATCH)) continue;
        await files.add(url.href).catch(() => {});
      }
      for (const href of data.pages ?? []) {
        const url = new URL(href, scope);
        if (url.origin !== scope.origin) continue;
        url.search = "";
        url.hash = "";
        if (await pages.match(url.href, MATCH)) continue;
        await savePage(pages, url.href).catch(() => {});
      }
      await trim(files);
    })(),
  );
});
