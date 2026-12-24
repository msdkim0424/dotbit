import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

// One small router: each page loads only its own code.
//   /        landing page (parents)
//   /play    the ten-minute nightly session (the product)
//   /parent  parent dashboard: account, children, nightly notes
//   /classic the older tutor-chat app, kept reachable while it is folded in
//   /privacy, /terms  legal pages
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const path = window.location.pathname.replace(/\/$/, "").slice(base.length) || "/";

const pages: Record<string, () => Promise<{ default: React.ComponentType }>> = {
  "/": () => import("./landing/Landing"),
  "/play": () => import("./session/TenMinutes"),
  "/parent": () => import("./parent/ParentHome"),
  "/classic": () => import("./App"),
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
