import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import { ear } from "./tools/ear/plugin.ts";

// Production is served as static files, so each page needs its own index.html for a direct visit or reload.
const PAGES = ["play", "parent", "privacy", "terms"];
function pageCopies() {
  return {
    name: "dotbit-page-copies",
    apply: "build" as const,
    closeBundle() {
      const dist = path.resolve(import.meta.dirname, "dist");
      const html = fs.readFileSync(path.join(dist, "index.html"));
      for (const page of PAGES) {
        fs.mkdirSync(path.join(dist, page), { recursive: true });
        fs.writeFileSync(path.join(dist, page, "index.html"), html);
      }
    },
  };
}

const port = Number(process.env.PORT || 5173);
const basePath = process.env.BASE_PATH || "/";

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    pageCopies(),
    ear(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
  },
  server: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
    },
    // On Replit the router sends /api to the API server. Elsewhere (this Mac), forward it there.
    ...(process.env.REPL_ID === undefined
      ? { proxy: { "/api": { target: `http://localhost:${process.env.API_PORT || 8080}`, changeOrigin: false } } }
      : {}),
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
