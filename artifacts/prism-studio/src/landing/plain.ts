// What a page says, for whoever opens it without running it: most AI models, some search engines, and a browser with its
// scripts turned off. The build puts it in the page's own index.html (vite.config.ts).
import { escaped, type Head, HEADS, SITE } from "../pages.ts";
import { ADVICE } from "./friends.ts";
import { named, SCENES } from "./scenes.ts";

const tag = (name: string, words: string) => `<${name}>${escaped(words)}</${name}>`;

export function plain(name: keyof typeof HEADS): string {
  const { title, description }: Head = HEADS[name];
  const advice = name in ADVICE ? ADVICE[name as keyof typeof ADVICE] : null;
  return [
    tag("h1", title),
    ...(advice
      ? [
          tag("p", advice.why),
          tag("h2", "What helps"),
          `<ol>${advice.helps.map(([what, how]) => `<li>${tag("h3", what)}${tag("p", how)}</li>`).join("")}</ol>`,
          ...(advice.ask ? [tag("p", advice.ask)] : []),
          `<p>From ${advice.from.map(([source, url]) => `<a href="${escaped(url)}">${escaped(source)}</a>`).join(", ")}</p>`,
        ]
      : [tag("p", description)]),
    ...(name === "which"
      ? SCENES.map(({ say, then }) => `${tag("h2", `“${say}”`)}<ul>${then.map(([who, does]) => tag("li", `${named(who)}: ${does}`)).join("")}</ul>`)
      : []),
    `<p><a href="${SITE}">FiveStudy Kids</a>: ten minutes a night of math, reading and writing for ages 4 to 8.</p>`,
  ].join("\n      ");
}
