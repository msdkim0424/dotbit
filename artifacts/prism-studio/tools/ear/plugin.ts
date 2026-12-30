// Ships the speech model that listens to "How did you know?" (docs/TALK.md) with the site, at /ear/1/.
//
// The model is too big for the repo: it sits beside this file in the Repl, ignored by git but published with the rest
// (or in EAR_DIR). Every file has to match the hash of the one that was tested (model.json). The program that runs it
// comes from npm.
// Without the model, talking isn't offered anywhere (__EAR__ is 0). That is fine while working on the app, but a build
// stops: families who use it would lose it without a word. EAR_DIR=none builds without it on purpose.
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { Plugin } from "vite";
import model from "./model.json" with { type: "json" };

/** Must match EAR_HOME in src/session/ear.ts. */
const AT = "ear/1";
const ENGINE = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];
const TYPES: Record<string, string> = { ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json" };

const sha256 = (file: string) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

/** Every file of the ear, by the name it has under /ear/1/. null when the model isn't here. */
function filesHere(): Map<string, string> | null {
  const home = path.join(process.env.EAR_DIR || import.meta.dirname, model.folder);
  if (!fs.existsSync(path.join(home, "config.json"))) return null;
  const files = new Map<string, string>();
  for (const [name, hash] of Object.entries(model.files)) {
    const file = path.join(home, name);
    if (sha256(file) !== hash) throw new Error(`${file} is not the file that was tested (tools/ear/model.json)`);
    files.set(`${model.folder}/${name}`, file);
  }
  const library = createRequire(createRequire(import.meta.url).resolve("@huggingface/transformers"));
  const engine = path.dirname(library.resolve("onnxruntime-web"));
  for (const name of ENGINE) files.set(name, path.join(engine, name));
  return files;
}

export function ear(): Plugin {
  const files = filesHere();
  const sizes = [...(files ?? [])].map(([name, file]) => ({ path: name, size: fs.statSync(file).size }));
  const list = JSON.stringify(sizes);
  let out = "";
  let assets = "";
  return {
    name: "dotbit-ear",
    config: () => ({ define: { __EAR__: sizes.reduce((n, f) => n + f.size, 0) } }),
    configResolved(config) {
      out = path.resolve(config.root, config.build.outDir, AT);
      assets = path.resolve(config.root, config.build.outDir, config.build.assetsDir);
      if (files) return;
      const what = `${model.folder} isn't in tools/ear, so nobody can talk to the buddy (docs/TALK.md)`;
      if (config.command === "build" && process.env.EAR_DIR !== "none") throw new Error(`${what}. EAR_DIR=none builds without it.`);
      config.logger.warn(what);
    },
    configureServer(server) {
      if (!files) return;
      server.middlewares.use(`/${AT}`, (req, res) => {
        const name = decodeURIComponent((req.url ?? "/").slice(1).split("?")[0]);
        const file = files.get(name);
        if (!file && name !== "files.json") {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader("content-type", TYPES[path.extname(name)] ?? "application/octet-stream");
        if (!file) {
          res.end(list);
          return;
        }
        res.setHeader("content-length", fs.statSync(file).size);
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (this.environment?.config.command === "serve") return;
      // Vite also puts the library's own copy of the program in assets/ (27 MB). ear.worker.ts never loads that one.
      for (const name of fs.readdirSync(assets)) if (/^ort-wasm.*\.wasm$/.test(name)) fs.rmSync(path.join(assets, name));
      if (!files) return;
      for (const [name, file] of files) {
        fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
        fs.copyFileSync(file, path.join(out, name));
      }
      fs.writeFileSync(path.join(out, "files.json"), list);
    },
  };
}
