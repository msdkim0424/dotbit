// /b-and-d: six pages to print for a child who mixes them up. Deb is on them, because she does it too.
import React, { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import { flushSync } from "react-dom";
import { LiveBuddy } from "../beads/LiveBuddy";
import { Hill } from "../components/Hill";
import { GROUND, useGround } from "../lib/ground";
import { inAnotherApp, useWayOut } from "../lib/outside";
import { HEADS } from "../pages";
import { Bed } from "./Bed";
import { B_AND_D, B_AND_D_FROM, PDF } from "./sheets";
import { href, PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import "./landing.css";
import "./make.css";
import "./bandD.css";

const at = (file: string) => `${import.meta.env.BASE_URL}sheets/${file}`;

export default function BandD() {
  const sheets = useRef<HTMLElement | null>(null);
  /** The only one that goes on paper. Without it, all of them do. */
  const [only, setOnly] = useState<string>();
  useTitle(HEADS["b-and-d"].title);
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
    <div className="k m b">
      <main>
        <section className="b-top">
          <SiteHeader />
          <div className="m-text">
            <h1>Six pages for b&nbsp;and&nbsp;d.</h1>
            <p>Free to print, for a child who mixes them&nbsp;up. Start with b. When b is easy, print&nbsp;d.</p>
            <div className="b-go">
              {prints && <button type="button" className="key key-act k-play" onClick={() => void print()}>Print all six</button>}
              <a {...pdf} className={prints ? "b-pdf" : "key key-act k-play"}>
                {prints && <FileText aria-hidden="true" />}
                Open the PDF
              </a>
            </div>
          </div>
          <Bed />
          <Hill />
        </section>
        <section className="b-sheets" ref={sheets} aria-label="The six pages">
          {B_AND_D.map(({ file, name, alt }, i) => (
            <figure key={file} data-off={(only && only !== file) || undefined}>
              <img src={at(`${file}.jpg`)} width={1600} height={2112} alt={alt} loading={i > 1 ? "lazy" : undefined} />
              <figcaption>
                {name}
                {prints && <button type="button" onClick={() => void print(file)}>Print<span className="sr-only"> {name}</span></button>}
              </figcaption>
            </figure>
          ))}
        </section>
        <section className="m-how">
          <h2>What helps</h2>
          <div>
            <ol>
              <li>Leave d in the drawer until b is easy. One letter at a&nbsp;time.</li>
              <li>Your child says the sound of the letter while they write&nbsp;it.</li>
              <li>No poster around? Two fists, knuckles together, thumbs up. That is a bed, and it starts with&nbsp;b.</li>
              <li>For a class, print as many as you&nbsp;like.</li>
            </ol>
            <img className="b-hands" src={at("bed-hands.jpg")} width={1200} height={800} loading="lazy"
              alt="Two fists with the knuckles together and the thumbs up. The left one is a b and the right one is a d, like the posts of a bed." />
            <p>
              Most children turn some letters round while they learn. <a href={href("deb")}>Why they do it, and when to ask a&nbsp;teacher</a>
            </p>
            <p className="b-from">From {B_AND_D_FROM.map(([source, url]) => <a key={url} href={url}>{source}</a>)}</p>
          </div>
        </section>
        <section className="m-end">
          <h2>Does yours still mix them up? Ten minutes a night, and after three nights Nora tells you how&nbsp;often.</h2>
          <PlayLink of="deb" />
          <div className="m-sleeper"><LiveBuddy who="mochi" mood="asleep" /></div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
