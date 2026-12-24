// The app's own Vite config with hot reload switched off, served either from the snapshot in e2e/.app
// (see snapshot.mjs) or, with E2E_SOURCE=live, from the working tree.
import live from "../artifacts/prism-studio/vite.config.ts";
import snapshot from "./.app/artifacts/prism-studio/vite.config.ts";

const base = process.env.E2E_SOURCE === "live" ? live : snapshot;
export default {
  ...base,
  server: { ...base.server, hmr: false },
};
