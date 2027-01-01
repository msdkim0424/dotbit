// Tells the search engines that listen for it which pages are new: Bing, Naver and others, through IndexNow. Google reads the sitemap.
//   node tools/announce.mjs [deb viv]     after a publish; without names, every page of the sitemap
// They check that the site is ours with the file in public/ that is named after what is in it.
import { readdirSync } from "node:fs";

const site = "https://kids.fivestudy.com";
const key = readdirSync(new URL("../public/", import.meta.url)).find((file) => /^[0-9a-f]{32}\.txt$/.test(file)).slice(0, -4);
if ((await (await fetch(`${site}/${key}.txt`)).text()).trim() !== key) throw new Error("The key isn't on the site yet. Publish first.");

const pages = [...(await (await fetch(`${site}/sitemap.xml`)).text()).matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => url);
const names = process.argv.slice(2);
const urlList = names.length ? pages.filter((url) => names.includes(new URL(url).pathname.replaceAll("/", ""))) : pages;
const answer = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${key}.txt`, urlList }),
});
console.log(answer.status, answer.statusText, urlList.join(" "));
