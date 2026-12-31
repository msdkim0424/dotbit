// /make: Nora and her friends as patterns for real beads, the small ones that are ironed together. Her wool is painted
// here first; on a device where a child plays, it starts with that child's own coat. The printed page has the board at
// its real size, so it goes under a clear one.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BeadBuddy } from "../beads/BeadBuddy";
import { nameOf, type Who } from "../beads/cast";
import { LiveBuddy } from "../beads/LiveBuddy";
import { beadCount, BOARD, patternOf } from "../beads/pattern";
import { WOOL as WHITE } from "../beads/nora";
import { beadsOf, FULL, WOOL_COLORS, WOOL_NAMES } from "../beads/wool";
import { Hill } from "../components/Hill";
import { GROUND, useGround } from "../lib/ground";
import { playTapSound } from "../lib/sfx";
import { HEADS } from "../pages";
import { loadDevice } from "../session/store";
import { WOOL } from "./coat";
import { PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import "./landing.css";
import "./make.css";

const EVERYONE: Who[] = ["nora", "bibo", "lumi", "mochi", "pip"];
const PAINTS = [...WOOL_COLORS.map((color, i) => ({ color, name: WOOL_NAMES[i] })), { color: WHITE, name: "White" }];
/** Pegs left free beside and above a pattern. */
const LEFT = 1;
const ABOVE = 3;

/** /make#hank starts with Hank. */
const asked = (): Who => EVERYONE.find((who) => `#${nameOf(who).toLowerCase()}` === window.location.hash) ?? "nora";

/** The last beads of the child who plays on this device, or a coat to begin with. */
function firstWool(): readonly string[] {
  const { children, activeId } = loadDevice();
  const child = children.find((c) => c.id === activeId) ?? children[0];
  return child?.nights.length ? beadsOf(child.nights, child.wool).slice(-FULL) : WOOL;
}

/** Beads that change colour together, as one shape. */
const discs = (at: [col: number, row: number][]) => at.map(([col, row]) => `M${col + 0.03} ${row + 0.5}a.47 .47 0 1 0 .94 0a.47 .47 0 1 0-.94 0`).join("");

export default function Make() {
  const [who, setWho] = useState(asked);
  const [wool, setWool] = useState(firstWool);
  const [paint, setPaint] = useState(WOOL_COLORS[0]);
  const board = useRef<SVGSVGElement | null>(null);
  const pattern = useMemo(() => patternOf(who, wool), [who, wool]);
  const count = beadCount(pattern);
  const name = nameOf(who);
  useTitle(HEADS.make.title);
  useGround(GROUND.sky);
  useEffect(() => {
    const moved = () => setWho(asked());
    window.addEventListener("hashchange", moved);
    return () => window.removeEventListener("hashchange", moved);
  }, []);

  const parts = useMemo(() => {
    const byPart = new Map<string, { color: string; at: [number, number][] }>();
    pattern.forEach((row, r) => row.forEach((bead, c) => {
      if (!bead) return;
      const key = String(bead.night ?? bead.name);
      const part = byPart.get(key) ?? { color: bead.color, at: [] };
      part.at.push([c + LEFT, r + ABOVE]);
      byPart.set(key, part);
    }));
    return [...byPart].map(([key, { color, at }]) => ({ key, color, d: discs(at) }));
  }, [pattern]);

  function pick(next: Who) {
    setWho(next);
    window.history.replaceState(null, "", `#${nameOf(next).toLowerCase()}`);
  }
  /** The wool under the finger gets the colour. */
  function brush(e: React.PointerEvent) {
    const { left, top, width } = board.current!.getBoundingClientRect();
    const peg = (px: number) => Math.floor((px / width) * BOARD);
    const night = pattern[peg(e.clientY - top) - ABOVE]?.[peg(e.clientX - left) - LEFT]?.night;
    if (night === undefined || (wool[night] ?? WHITE) === paint) return;
    playTapSound(night);
    setWool((was) => Array.from({ length: FULL }, (_, n) => (n === night ? paint : was[n] ?? WHITE)));
  }

  return (
    <div className="k m">
      <main>
        <section className="m-top">
          <SiteHeader />
          <div className="m-text">
            <h1>Make {name} out of&nbsp;beads.</h1>
            <p>Free patterns for the 5&nbsp;mm beads you iron, like Hama Midi and Perler.</p>
            <div className="m-who" role="group" aria-label="Pattern">
              {EVERYONE.map((one) => (
                <button key={one} type="button" className="key" aria-pressed={one === who} data-lit={one === who || undefined} onClick={() => pick(one)}>
                  <BeadBuddy who={one} wool={one === "nora" ? wool : undefined} />
                  {nameOf(one)}
                </button>
              ))}
            </div>
          </div>
          <svg ref={board} className="m-board" viewBox={`0 0 ${BOARD} ${BOARD}`} role="img" aria-label={`${name} on a board of ${BOARD} by ${BOARD} pegs`}
            data-paint={who === "nora" || undefined}
            onPointerDown={brush} onPointerMove={(e) => e.buttons && brush(e)}>
            <pattern id="pegs" width="1" height="1" patternUnits="userSpaceOnUse">
              <circle cx=".5" cy=".5" r=".1" />
            </pattern>
            <rect className="m-edge" x=".05" y=".05" width={BOARD - 0.1} height={BOARD - 0.1} rx=".8" />
            <rect width={BOARD} height={BOARD} fill="url(#pegs)" />
            {parts.map(({ key, color, d }) => <path key={key} d={d} fill={color} />)}
          </svg>
          <div className="m-tools">
            {who === "nora" && (
              <div className="m-paint" role="group" aria-label="Paint her wool">
                <h2>Paint her wool</h2>
                <button type="button" onClick={() => setWool(Array.from({ length: FULL }, () => WOOL_COLORS[Math.floor(Math.random() * WOOL_COLORS.length)]))}>Mix</button>
                <div>
                  {PAINTS.map(({ color, name: called }) => (
                    <button key={called} type="button" aria-label={called} aria-pressed={paint === color} onClick={() => setPaint(color)}>
                      <i className="bead" style={{ backgroundColor: color }} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button type="button" className="key key-act k-play" onClick={() => window.print()}>Print</button>
          </div>
          <Hill />
        </section>
        <section className="m-how">
          <div>
            <h2>{count.reduce((sum, { n }) => sum + n, 0)} beads</h2>
            <ul>
              {count.map(({ name: called, color, n }) => (
                <li key={called}>
                  <svg viewBox="0 0 1 1" aria-hidden="true"><path d={discs([[0, 0]])} fill={color} /></svg>
                  {called} <b>{n}</b>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>How to make {who === "nora" || who === "lumi" || who === "mochi" ? "her" : "him"}</h2>
            <ol>
              <li><span className="m-screen">Print the page at 100% and put it</span><span className="m-paper">Put this page</span> under a clear board of {BOARD} by {BOARD} pegs. With any other board, copy it peg by&nbsp;peg.</li>
              <li>Your child puts the beads&nbsp;on.</li>
              <li>You iron: medium heat, no steam, and ironing paper on top. Let it cool, turn it over and iron the other&nbsp;side.</li>
            </ol>
            <p>Hama says from age 5, Perler from age 6. The beads are small enough to choke&nbsp;on.</p>
          </div>
        </section>
        <section className="m-end">
          <h2>Nora also plays ten minutes of math, reading and writing with your child every&nbsp;night.</h2>
          <PlayLink />
          <div className="m-sleeper"><LiveBuddy who="nora" wool={wool} mood="asleep" /></div>
          <Hill />
        </section>
        <footer className="m-paper m-foot">
          <p><i /> This line is 5 cm long. If yours isn&apos;t, print again at 100%.</p>
          <p><img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" /> <span><b>kids.fivestudy.com</b> Ten minutes of math, reading and writing a night, for ages 4 to 8.</span></p>
        </footer>
      </main>
      <SiteFooter />
    </div>
  );
}
