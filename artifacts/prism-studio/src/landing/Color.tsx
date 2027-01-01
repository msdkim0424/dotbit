// /color: pages to print. Nora sleeps under a dream full of beads, with a number, a sum or a letter on each one, and the answer
// is a colour. Then there is something to see in the dream, and its word to write. /color#deb/b-or-d opens with that one.
import React, { useEffect, useRef, useState } from "react";
import { Download, Share } from "lucide-react";
import { LiveBuddy } from "../beads/LiveBuddy";
import { disc } from "../beads/paint";
import { Hill } from "../components/Hill";
import { GROUND, useGround } from "../lib/ground";
import { inAnotherApp } from "../lib/outside";
import { HEADS } from "../pages";
import { canSend, sendPicture } from "../parent/picture";
import { WOOL } from "./coat";
import { drawDream } from "./dreamSheet";
import { ACROSS, CRAYONS, type Crayon, HIDDEN, type Hidden, LEVELS, type Level } from "./hidden";
import { HIGH, WIDE } from "./sheet";
import { href, PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import "./landing.css";
import "./make.css";
import "./chart.css";
import "./color.css";

/** What the address asks for, or a frog and some adding. For a word without a picture, one of the others. */
function asked(): { hidden: Hidden; level: Level } {
  const [word = "", level] = window.location.hash.slice(1).toLowerCase().split("/");
  const sum = [...(word || "frog")].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  return {
    hidden: HIDDEN.find((h) => h.word.toLowerCase() === (word || "frog")) ?? HIDDEN[sum % HIDDEN.length],
    level: LEVELS.find((l) => l.is === level)?.is ?? "adding",
  };
}

/** What is in the dream, for the grown-up who picks it. */
function Small({ of }: { of: Hidden }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    const step = ctx.canvas.width / ACROSS;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    of.beads.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch !== ".") disc(ctx, (c + 0.5) * step, (r + 0.5) * step, step * 0.5, CRAYONS[ch as Crayon][1]);
    }));
  }, [of]);
  return <canvas ref={canvas} width={180} height={180} aria-hidden="true" />;
}

export default function Color() {
  const sheet = useRef<HTMLCanvasElement | null>(null);
  const [{ hidden, level }, setPick] = useState(asked);
  useTitle(HEADS.color.title);
  useGround(GROUND.sky);
  useEffect(() => {
    const moved = () => setPick(asked());
    window.addEventListener("hashchange", moved);
    return () => window.removeEventListener("hashchange", moved);
  }, []);
  useEffect(() => void drawDream(sheet.current!, hidden, level), [hidden, level]);

  function pick(next: Partial<{ hidden: Hidden; level: Level }>) {
    const now = { hidden, level, ...next };
    setPick(now);
    window.history.replaceState(null, "", `#${now.hidden.word.toLowerCase()}/${now.level}`);
  }
  const send = () =>
    sheet.current!.toBlob((blob) => blob && void sendPicture(new File([blob], "nora-dreams.png", { type: "image/png" })), "image/png");
  // A page inside another app has no printer.
  const prints = !inAnotherApp();
  const sends = canSend();
  return (
    <div className="k m c d">
      <main>
        <section className="m-top">
          <SiteHeader />
          <div className="m-text">
            <h1>What is Nora dreaming about?</h1>
            <p>Color by number pages, free to print. Your child does the math in the beads, colors them and finds out. Then they write the&nbsp;word.</p>
            <div className="m-who" role="group" aria-label="On the beads">
              {LEVELS.map(({ is, name, like }) => (
                <button key={is} type="button" className="key" aria-label={name} aria-pressed={is === level} data-lit={is === level || undefined} onClick={() => pick({ level: is })}>
                  {like}
                </button>
              ))}
            </div>
          </div>
          <canvas ref={sheet} width={WIDE} height={HIGH} className="c-sheet" role="img"
            aria-label={`A page to color: ${LEVELS.find((l) => l.is === level)!.name}, with ${/^[a-z]/.test(hidden.word) ? "a " : ""}${hidden.word} hidden in 177 beads`} />
          <div className="m-tools">
            <div className="d-what" role="group" aria-label="In the dream">
              {HIDDEN.map((one) => (
                <button key={one.word} type="button" aria-pressed={one === hidden} onClick={() => pick({ hidden: one })}>
                  <Small of={one} />
                  {one.word}
                </button>
              ))}
            </div>
            {prints && <button type="button" className="key key-act k-play" onClick={() => window.print()}>Print</button>}
            <button type="button" className={prints ? "c-send" : "key key-act k-play"} onClick={send}>
              {sends ? <Share aria-hidden="true" /> : <Download aria-hidden="true" />}
              {sends ? "Send" : "Save"} it as a picture
            </button>
          </div>
          <Hill />
        </section>
        <section className="m-how">
          <h2>What helps</h2>
          <ol>
            <li>One color at a time. Pick a number from the key and find all of its&nbsp;beads.</li>
            <li>Stuck on 8 + 6? Take 2 from the 6 to make 10. There are 4 left, so it&apos;s&nbsp;14.</li>
            <li>Stop after ten minutes. The rest of the dream is still there tomorrow.</li>
            <li>Does your child mix up b and d? <a href={href("b-and-d")}>There are six pages for&nbsp;that.</a></li>
            <li>For a class, print as many as you&nbsp;like.</li>
          </ol>
          <img className="d-half" src={`${import.meta.env.BASE_URL}color-frog.jpg`} width={1000} height={1320} loading="lazy"
            alt="A color by number page with adding to 10. The top half is colored in with crayons, and it is starting to be a frog." />
        </section>
        <section className="m-end">
          <h2>In the app, Nora dreams about a word your child read that&nbsp;night.</h2>
          <PlayLink />
          <div className="m-sleeper"><LiveBuddy who="nora" wool={WOOL} mood="asleep" /></div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
