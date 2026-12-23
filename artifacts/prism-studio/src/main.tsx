import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

// The ten-minute session lives at /play and loads none of the account or chat code.
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const isSession = window.location.pathname.replace(/\/$/, "") === `${base}/play`;
const Page = isSession ? lazy(() => import("./session/TenMinutes")) : lazy(() => import("./App"));

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  </React.StrictMode>
);
