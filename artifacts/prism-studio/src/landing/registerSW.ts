// Registers the offline worker (public/sw.js). Loaded by index.html on every page, production builds only.
// After it's in place, it is told which files this visit already loaded, and the nightly session's code is
// fetched once, so /play opens offline even if tonight's first visit started on the landing page.

const base = import.meta.env.BASE_URL;

function keep() {
  const sw = navigator.serviceWorker.controller;
  if (!sw) return;
  const files = performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .filter((name) => name.startsWith(location.origin));
  sw.postMessage({ type: "keep", files, pages: [location.href] });
}

async function start() {
  try {
    await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((done) => {
        navigator.serviceWorker.addEventListener("controllerchange", () => done(), { once: true });
        setTimeout(done, 4000);
      });
    }
    keep();
    if (!location.pathname.replace(/\/$/, "").endsWith("/play")) {
      await import("../session/TenMinutes").catch(() => {});
    }
    // Some files load after the first moment (the page's own code, pictures, fonts); catch those too.
    setTimeout(keep, 2500);
  } catch {
    // No offline copy this time. Everything still works online.
  }
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  if (document.readyState === "complete") void start();
  else window.addEventListener("load", () => void start(), { once: true });
}

export {};
