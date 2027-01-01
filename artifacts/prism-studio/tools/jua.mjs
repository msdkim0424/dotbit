// Gabarito has no Korean. Jua does (SIL Open Font License), and Google sends only the letters that are asked for: the ones that
// are in `files`. For films and picture posts. The app's own are made by src/landing/tools/make-korean.mjs.
import { readFileSync, writeFileSync } from "node:fs";

export async function jua(to, ...files) {
  const letters = [...new Set(files.flatMap((file) => readFileSync(file, "utf8").match(/[가-힣]/g) ?? []))].sort().join("");
  const headers = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" };
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Jua&text=${encodeURIComponent(letters)}`, { headers })).text();
  writeFileSync(to, Buffer.from(await (await fetch(/url\(([^)]+)\) format\('woff2'\)/.exec(css)[1])).arrayBuffer()));
}
