// /b-and-d: six pages to print for a child who mixes them up. Deb is on them, because she does it too. /b-and-d-ko is the same
// page in Korean, for the film and the posts that are.
import React, { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import { flushSync } from "react-dom";
import { LiveBuddy } from "../beads/LiveBuddy";
import { Hill } from "../components/Hill";
import { GROUND, useGround } from "../lib/ground";
import { inAnotherApp, useWayOut } from "../lib/outside";
import { HEADS } from "../pages";
import { Bed } from "./Bed";
import { B_AND_D, B_AND_D_FROM, bedPage, PDF, WORDS } from "./sheets";
import { href, PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import "./landing.css";
import "./korean.css";
import "./make.css";
import "./bandD.css";

const base = import.meta.env.BASE_URL;
const at = (file: string) => `${base}sheets/${file}`;

export default function BandD() {
  const page = bedPage(window.location.pathname);
  const say = WORDS[page];
  const sheets = useRef<HTMLElement | null>(null);
  /** The only one that goes on paper. Without it, all of them do. */
  const [only, setOnly] = useState<string>();
  useTitle(HEADS[page].title);
  useGround(GROUND.sky);
  useEffect(() => {
    const done = () => setOnly(undefined);
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, []);

  async function print(one?: string) {
    flushSync(() => setOnly(one));
    // Those further down the page may not be here yet.
    await Promise.all([...sheets.current!.querySelectorAll("img")].map((img) => {
      img.loading = "eager";
      return img.decode().catch(() => {});
    }));
    window.print();
  }
  // A page inside another app has no printer.
  const prints = !inAnotherApp();
  const pdf = useWayOut(at(PDF));
  return (
    <div className="k m b" lang={say.lang}>
      {say.lang === "ko" && <link rel="preload" as="font" type="font/woff2" crossOrigin="" href={`${base}fonts/jua-korean.woff2`} />}
      <main>
        <section className="b-top">
          <SiteHeader>
            <a href={href(say.other[0])} lang={WORDS[say.other[0]].lang}>{say.other[1]}</a>
          </SiteHeader>
          <div className="m-text">
            <h1>{say.title}</h1>
            <p>{say.text}</p>
            <div className="b-go">
              {prints && <button type="button" className="key key-act k-play" onClick={() => void print()}>{say.all}</button>}
              <a {...pdf} className={prints ? "b-pdf" : "key key-act k-play"}>
                {prints && <FileText aria-hidden="true" />}
                {say.pdf}
              </a>
            </div>
          </div>
          <Bed />
          <Hill />
        </section>
        <section className="b-sheets" ref={sheets} aria-label={say.sheets}>
          {B_AND_D.map(({ file }, i) => (
            <figure key={file} data-off={(only && only !== file) || undefined}>
              <img src={at(`${file}.jpg`)} width={1600} height={2112} alt={say.names[i][1]} loading={i > 1 ? "lazy" : undefined} />
              <figcaption>
                {say.names[i][0]}
                {prints && <button type="button" onClick={() => void print(file)}>{say.print}<span className="sr-only"> {say.names[i][0]}</span></button>}
              </figcaption>
            </figure>
          ))}
        </section>
        <section className="m-how">
          <h2>{say.help}</h2>
          <div>
            <ol>{say.tips.map((tip) => <li key={tip}>{tip}</li>)}</ol>
            <img className="b-hands" src={at("bed-hands.jpg")} width={1200} height={800} loading="lazy" alt={say.hands} />
            <p>
              {say.normal} <a href={href("deb")}>{say.why}</a>
            </p>
            <p className="b-from">{say.from} {B_AND_D_FROM.map(([source, url]) => <a key={url} href={url}>{source}</a>)}</p>
          </div>
        </section>
        <section className="m-end">
          <h2>{say.end}</h2>
          {say.endText && <p>{say.endText}</p>}
          <PlayLink of="deb">{say.play}</PlayLink>
          <div className="m-sleeper"><LiveBuddy who="mochi" mood="asleep" /></div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
