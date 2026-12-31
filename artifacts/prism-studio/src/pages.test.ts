import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ADVICE } from "./landing/friends.ts";
import { plain } from "./landing/plain.ts";
import { escaped, type Head, HEADS, pageOf, SITE, sitemap } from "./pages.ts";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const names = Object.keys(HEADS) as (keyof typeof HEADS)[];

test("every page's own index.html has its title, its address and its picture", () => {
  for (const name of names) {
    const page = pageOf(html, name, plain(name));
    const { title, description, picture, like = name }: Head = HEADS[name];
    assert.ok(page.includes(`<title>${title}</title>`), name);
    assert.ok(page.includes(`<link rel="canonical" href="${SITE}${like}/" />`), name);
    assert.equal(page.split(`content="${title}"`).length, 3, `${name}: og and twitter title`);
    assert.equal(page.split(`content="${description}"`).length, 4, `${name}: three descriptions`);
    assert.equal(page.split(`${SITE}${picture ?? "opengraph.png"}`).length, 3, `${name}: og and twitter picture`);
    // Nothing else changed, but for its words.
    const rest = (all: string) => all.slice(all.indexOf("<!-- Installable app -->")).replace(/<noscript>[^]*<\/noscript>/, "");
    assert.equal(rest(page), rest(html));
  }
});

test("a page can be read without running it", () => {
  for (const name of names) assert.ok(pageOf(html, name, plain(name)).includes(`<h1>${escaped(HEADS[name].title)}</h1>`), name);
  for (const [name, { why, helps, ask = "", from }] of Object.entries(ADVICE)) {
    const page = pageOf(html, name as keyof typeof ADVICE, plain(name as keyof typeof ADVICE));
    for (const words of [why, ask, ...helps.flat(), ...from.flat()]) assert.ok(page.includes(escaped(words)), `${name}: ${words}`);
  }
});

test("a search result has room for every title and description", () => {
  for (const name of names) {
    assert.ok(HEADS[name].title.length <= 70, `${name}: a title of ${HEADS[name].title.length}`);
    assert.ok(HEADS[name].description.length <= 170, `${name}: a description of ${HEADS[name].description.length}`);
  }
});

test("the sitemap lists the pages to read", () => {
  const copies = names.filter((name) => (HEADS[name] as Head).like);
  assert.deepEqual(copies, ["a-hank", "a-viv", "a-deb", "a-jeff"]);
  assert.equal(sitemap().split("<loc>").length - 1, names.length - copies.length + 1);
  assert.ok(!sitemap().includes("play") && !sitemap().includes("parent") && !sitemap().includes("a-jeff"));
});
