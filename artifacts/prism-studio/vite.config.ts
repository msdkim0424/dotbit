import { defineConfig, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";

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
/**
 * The speech model for "How did you know? Tell me!" (docs/TALK.md) is too big for the repo, and talking is off unless
 * it is turned on. `EAR_DIR=<folder> vite dev` serves it at /ear/.
 */
export function ear() {
  return {
    name: "dotbit-ear",
    configureServer(server: ViteDevServer) {
      const dir = process.env.EAR_DIR;
      if (!dir) return;
      server.middlewares.use("/ear", (req, res) => {
        const file = path.join(dir, path.normalize(decodeURIComponent((req.url ?? "/").split("?")[0])));
        if (!file.startsWith(dir) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
          res.statusCode = 404;
          res.end();
          return;
        }
        const types: Record<string, string> = { ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json" };
        res.setHeader("content-type", types[path.extname(file)] ?? "application/octet-stream");
        res.setHeader("content-length", fs.statSync(file).size);
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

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
