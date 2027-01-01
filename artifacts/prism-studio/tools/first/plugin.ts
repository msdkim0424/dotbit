// What each page shows first, drawn while building and kept in the page's own index.html: its words, buttons and colours,
// where they belong, and pictures of the animals at the top (beads/LiveBuddy.tsx). On a slow phone that is two seconds
// sooner, because Replit's host sends every script uncompressed. main.tsx puts the real page in its place.
import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer, type Plugin, type ResolvedConfig, type Rollup } from "vite";
import { HEADS, pageOf, sitemap } from "../../src/pages.ts";

type Page = "" | keyof typeof HEADS;
/** Under src/, as in main.tsx. */
const FILES: Record<Page, string> = {
  "": "landing/Landing.tsx",
  make: "landing/Make.tsx",
  chart: "landing/Chart.tsx",
  color: "landing/Color.tsx",
  "b-and-d": "landing/BandD.tsx",
  "b-and-d-ko": "landing/BandD.tsx",
  dream: "landing/Dive.tsx",
  "2027": "landing/Year.tsx",
  "2027-ko": "landing/Year.tsx",
  which: "landing/Which.tsx",
  "a-hank": "landing/Which.tsx",
  "a-viv": "landing/Which.tsx",
  "a-deb": "landing/Which.tsx",
  "a-jeff": "landing/Which.tsx",
  hank: "landing/Friend.tsx",
  viv: "landing/Friend.tsx",
  deb: "landing/Friend.tsx",
  jeff: "landing/Friend.tsx",
  privacy: "landing/Privacy.tsx",
  terms: "landing/Terms.tsx",
};
/** What these show depends on what is saved on the device. They only get their files sooner, and the landing page's head. */
const SCREENS = { play: "session/TenMinutes.tsx", parent: "parent/ParentHome.tsx" };

/** What a page asks the browser for while it is drawn: a phone that can send things, with nothing saved on it yet. */
function standIn(page: Page) {
  const set = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set("window", { location: { pathname: `/${page}`, hash: "", search: "" }, matchMedia: () => ({ matches: false }) });
  set("navigator", { userAgent: "", maxTouchPoints: 5, share() {}, canShare: () => true });
  set("localStorage", { getItem: () => null, setItem() {} });
}

export function firstLook(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "first-look",
    apply: "build",
    configResolved(resolved) {
      config = resolved;
    },
    async writeBundle({ dir }, bundle) {
      const chunks = Object.values(bundle).filter((file): file is Rollup.OutputChunk => file.type === "chunk");
      const html = fs.readFileSync(path.join(dir!, "index.html"), "utf8");

      /**
       * A page's style files in the order its imports ask for them, what it shares with other pages first and its own last.
       * Where two rules tie, the later file wins, so in any other order a page looks different here than in the dev server.
       */
      const stylesOf = (page: string) => {
        const seen = new Set<string>();
        const ids: string[] = [];
        const walk = (id: string) => {
          if (seen.has(id)) return;
          seen.add(id);
          this.getModuleInfo(id)?.importedIds.forEach(walk);
          if (id.endsWith(".css")) ids.push(id);
        };
        walk(page);
        // Vite names a style file after the script it goes with, or after itself where there is none.
        return ids.map((id) => {
          const name = `${chunks.find((c) => c.moduleIds.includes(id))?.name ?? path.basename(id, ".css")}.css`;
          const file = Object.values(bundle).find((one) => one.type === "asset" && one.names.includes(name));
          if (!file) throw new Error(`No style file for ${id}`);
          return file.fileName;
        });
      };

      /** The scripts and styles of a page, asked for together with the page and not one after the other. */
      const files = (file: string) => {
        const links = new Set<string>();
        const add = (chunk?: Rollup.OutputChunk) => {
          if (!chunk || html.includes(chunk.fileName) || links.has(chunk.fileName)) return;
          links.add(chunk.fileName);
          chunk.viteMetadata?.importedCss.forEach((css) => links.add(css));
          chunk.imports.forEach((name) => add(chunks.find((c) => c.fileName === name)));
        };
        const start = chunks.find((c) => c.facadeModuleId === path.join(config.root, "src", file));
        if (!start) throw new Error(`No script starts with src/${file}`);
        add(start);
        const styles = stylesOf(start.facadeModuleId!);
        const isStyle = (name: string) => name.endsWith(".css");
        return [...links]
          .filter((name) => !html.includes(name))
          .sort((a, b) => Number(isStyle(b)) - Number(isStyle(a)) || styles.lastIndexOf(a) - styles.lastIndexOf(b))
          .map((name) => `<link rel="${name.endsWith(".css") ? "stylesheet" : "modulepreload"}" crossorigin href="${config.base}${name}">`)
          .join("\n    ");
      };
      const save = (page: string, text: string) => {
        fs.mkdirSync(path.join(dir!, page), { recursive: true });
        fs.writeFileSync(path.join(dir!, page, "index.html"), text);
      };
      const put = (text: string, find: string, value: string) => {
        if (!text.includes(find)) throw new Error(`index.html has no ${find}`);
        return text.replace(find, () => value);
      };
      const withFiles = (text: string, file: string) => put(text, "</head>", `  ${files(file)}\n  </head>`);

      for (const [page, file] of Object.entries(SCREENS)) save(page, withFiles(html, file));

      const app = await createServer({
        configFile: false, root: config.root, base: config.base, mode: "production", logLevel: "error", appType: "custom",
        server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
        // Not the dev server's cache: that one may be running next to this build.
        cacheDir: path.join(config.cacheDir, "first"), plugins: [react()],
      });
      try {
        for (const [page, file] of Object.entries(FILES) as [Page, string][]) {
          standIn(page);
          const { default: Shown } = await app.ssrLoadModule(`/src/${file}`);
          const look = renderToStaticMarkup(createElement(Shown));
          save(page, put(withFiles(page ? pageOf(html, page) : html, file), `<div id="root"></div>`, `<div id="root">${look}</div>`));
        }
      } finally {
        await app.close();
      }
      fs.writeFileSync(path.join(dir!, "sitemap.xml"), sitemap());
    },
  };
}
