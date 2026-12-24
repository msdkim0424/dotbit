// Copies the app as of a git commit (default HEAD) into e2e/.app, so the suite tests committed code
// rather than files other people are halfway through editing. E2E_SOURCE=live skips this and tests the working tree.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const repo = path.resolve(here, "..");
const out = path.join(here, ".app");
if (process.env.E2E_SOURCE === "live") {
  console.log("e2e: testing the live working tree");
  process.exit(0);
}
const ref = process.env.E2E_REF || "HEAD";
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
execSync(`git -C "${repo}" archive ${ref} artifacts/prism-studio tsconfig.base.json | tar -x -C "${out}"`, { stdio: "inherit" });
fs.symlinkSync(path.join(repo, "artifacts/prism-studio/node_modules"), path.join(out, "artifacts/prism-studio/node_modules"));
const sha = execSync(`git -C "${repo}" rev-parse --short ${ref}`).toString().trim();
fs.writeFileSync(path.join(out, "COMMIT"), sha + "\n");
console.log(`e2e: testing commit ${sha}`);
