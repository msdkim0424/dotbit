// Serves a built app the way Replit's static host does, so the production tests meet what a visitor meets:
// a folder asked for without its slash (/play) answers 301 to /play/, a path that doesn't exist is a plain-text 404
// (no fallback to the home page), and a file over 32 MB is a 500. Nothing is compressed, and a browser asks about every file
// again before using the copy it has (304). Checked against the published app, January 1, 2027.
//
// Run: node replit-static.mjs <folder> <port>
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const port = Number(process.argv[3]);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
  ".webp": "image/webp", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm", ".txt": "text/plain; charset=utf-8", ".jpg": "image/jpeg", ".pdf": "application/pdf", ".xml": "application/xml",
};

http
  .createServer((req, res) => {
    const { pathname, search } = new URL(req.url, "http://localhost");
    let file = path.join(root, decodeURIComponent(pathname));
    const missing = () => res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("404 page not found\n");
    if (file !== root && !file.startsWith(root + path.sep)) return missing();
    let stat = fs.statSync(file, { throwIfNoEntry: false });
    if (stat?.isDirectory()) {
      if (!pathname.endsWith("/")) {
        return res.writeHead(301, { location: `${pathname}/${search}`, "cache-control": "no-cache, must-revalidate" }).end();
      }
      file = path.join(file, "index.html");
      stat = fs.statSync(file, { throwIfNoEntry: false });
    }
    if (!stat?.isFile()) return missing();
    if (stat.size > 32 * 1024 * 1024) return res.writeHead(500, { "content-type": "text/html" }).end();
    const saved = new Date(stat.mtime.setMilliseconds(0));
    const headers = { "cache-control": "private", expires: new Date().toUTCString(), "last-modified": saved.toUTCString() };
    if (new Date(req.headers["if-modified-since"] ?? 0) >= saved) return res.writeHead(304, headers).end();
    res.writeHead(200, { ...headers, "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "content-length": stat.size });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, "localhost", () => console.log(`serving ${root} on ${port}`));
