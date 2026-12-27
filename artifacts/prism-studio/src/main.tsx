import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

// One small router: each page loads only its own code.
//   /        landing page (parents)
//   /play    the ten-minute nightly session (the product)
//   /parent  parent page: the week, the notes, what the child knows, settings
//   (the older tutor-chat app in App.tsx is not routed; see the note below)
//   /privacy, /terms  legal pages
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const path = window.location.pathname.replace(/\/$/, "").slice(base.length) || "/";

const pages: Record<string, () => Promise<{ default: React.ComponentType }>> = {
  "/": () => import("./landing/Landing"),
  "/play": () => import("./session/TenMinutes"),
  "/parent": () => import("./parent/ParentHome"),
  // /classic (the old tutor-chat app) is off: it sends a child's name to an outside AI service, which the privacy page rules out.
  "/privacy": () => import("./landing/Privacy"),
  "/terms": () => import("./landing/Terms"),
};
const Page = lazy(pages[path] ?? pages["/"]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  </React.StrictMode>
);
