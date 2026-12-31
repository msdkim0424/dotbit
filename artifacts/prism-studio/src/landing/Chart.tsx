// /chart: Nora for the fridge, to print. Every night a child finds the next number and colours that bead, and 25 make a lamb.
// On a device where a child plays, it has their name, and the beads they have already are filled in.
import React, { useEffect, useRef, useState } from "react";
import { Download, Share } from "lucide-react";
import { LiveBuddy } from "../beads/LiveBuddy";
import { beadsOf, flock } from "../beads/wool";
import { Hill } from "../components/Hill";
import { GROUND, useGround } from "../lib/ground";
import { inAnotherApp } from "../lib/install";
import { HEADS } from "../pages";
import { canSend, sendPicture } from "../parent/picture";
import { loadDevice } from "../session/store";
import { WOOL } from "./Hero";
import { drawSheet, HIGH, WIDE } from "./sheet";
import { PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import "./landing.css";
import "./make.css";
import "./chart.css";

/** Whose chart it is: the child in the address (from the parent page), or the one who plays on this device. */
function whose(): { name?: string; wool: readonly string[] } {
  const { children, activeId } = loadDevice();
  const asked = decodeURIComponent(window.location.hash.slice(1));
  const child = children.find((c) => c.id === asked) ?? children.find((c) => c.id === activeId) ?? children[0];
  return child ? { name: child.name, wool: flock(beadsOf(child.nights, child.wool)).wool } : { wool: [] };
}

export default function Chart() {
  const sheet = useRef<HTMLCanvasElement | null>(null);
  const [{ name, wool }] = useState(whose);
  useTitle(HEADS.chart.title);
  useGround(GROUND.pink);
  useEffect(() => void drawSheet(sheet.current!, { name, wool }), [name, wool]);

  const send = () =>
    sheet.current!.toBlob((blob) => blob && void sendPicture(new File([blob], "nora-for-the-fridge.png", { type: "image/png" })), "image/png");
  // A page inside another app has no printer.
  const prints = !inAnotherApp();
  const sends = canSend();
  return (
    <div className="k m c">
      <main>
        <section className="m-top">
          <SiteHeader />
          <div className="m-text">
            <h1>Nora for your&nbsp;fridge.</h1>
            <p>After ten minutes of math, reading or writing, your child finds the next number and colors that bead. 25&nbsp;beads make a&nbsp;lamb.</p>
          </div>
          <canvas ref={sheet} width={WIDE} height={HIGH} className="c-sheet" role="img"
            aria-label={`${name ? `${name}'s beads` : "My beads"}: Nora with a number in each of her 25 beads, and a lamb to name`} />
          <div className="m-tools">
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
            <li>Pick a time that comes every night anyway, like right after the&nbsp;bath.</li>
            <li>Ten minutes, and then stop. A child who wants one more is back tomorrow.</li>
            <li>A night off is fine. The bead&nbsp;waits.</li>
            <li>With all 25, color the lamb and give it a name. Then print the next&nbsp;one.</li>
          </ol>
        </section>
        <section className="m-end">
          <h2>No idea what to do for ten minutes? Nora brings the puzzles, and falls asleep when time is&nbsp;up.</h2>
          <PlayLink />
          <div className="m-sleeper"><LiveBuddy who="nora" wool={wool.length ? wool : WOOL} mood="asleep" /></div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
