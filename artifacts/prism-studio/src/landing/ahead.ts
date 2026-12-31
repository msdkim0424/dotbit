// Once a page is there, gets the nightly session's code, so Play opens at once. Loaded by index.html on every page, in
// production builds only. Where the browser has offline workers, it goes through ours (public/sw.js), so /play opens offline
// even if tonight's first visit started on the landing page. Instagram, KakaoTalk and the like open links in a browser of
// their own that has none, and that is where most people first see us.

const base = import.meta.env.BASE_URL;

/** Tells the worker which files this visit already loaded. */
function keep() {
  const sw = navigator.serviceWorker.controller;
  if (!sw) return;
  const files = performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .filter((name) => name.startsWith(location.origin));
  sw.postMessage({ type: "keep", files, pages: [location.href] });
}

async function offline() {
  await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise<void>((done) => {
      navigator.serviceWorker.addEventListener("controllerchange", () => done(), { once: true });
      setTimeout(done, 4000);
    });
  }
  keep();
}

async function start() {
  const worker = "serviceWorker" in navigator;
  // Without it, everything still works online.
  if (worker) await offline().catch(() => {});
  if (!location.pathname.replace(/\/$/, "").endsWith("/play")) await import("../session/TenMinutes").catch(() => {});
  // Some files load after the first moment (the page's own code, pictures, fonts); catch those too.
  if (worker) setTimeout(keep, 2500);
}

if (import.meta.env.PROD) {
  if (document.readyState === "complete") void start();
  else window.addEventListener("load", () => void start(), { once: true });
}

export {};
