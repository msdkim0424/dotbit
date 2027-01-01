// /hank, /viv, /deb and /jeff: what this friend always does, what helps a child who does it too, and a puzzle to try.
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BeadBuddy } from "../beads/BeadBuddy";
import { nameOf } from "../beads/cast";
import { beadReady } from "../beads/paint";
import { Hill } from "../components/Hill";
import { useGround } from "../lib/ground";
import { HEADS } from "../pages";
import { canSend, sendPicture } from "../parent/picture";
import { ADVICE, DOES, type HabitOf, LOOK, NAMES } from "./friends";
import { ACTS } from "./Habits";
import type { Level } from "./hidden";
import { WOOL } from "./coat";
import { Puzzle } from "./Puzzle";
import { href, Later, PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import { TIP, TIPS } from "./tips";
import { tipsPicture } from "./tipsPicture";
import "./landing.css";
import "./friend.css";

/** What a parent finds out after three nights. */
const YOURS: Record<HabitOf, string> = {
  hank: "counts everything from\u00a0one",
  viv: "reads the first letter and\u00a0guesses",
  deb: "mixes up b\u00a0and\u00a0d",
  jeff: "answers before\u00a0counting",
};

/** The page to colour where a child finds them: what is on the beads, and what a parent calls it. */
const PAGE: Record<HabitOf, [level: Level, called: string]> = {
  hank: ["adding", "of adding"],
  viv: ["b-or-d", "of letters"],
  deb: ["b-or-d", "of b and\u00a0d"],
  jeff: ["numbers", "of numbers"],
};

/** What the words under it say, as a picture. */
function Tip({ of, i }: { of: HabitOf; i: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    void Promise.all([beadReady(), document.fonts.load("800 60px Gabarito")]).then(() => {
      const ctx = ref.current?.getContext("2d");
      if (!ctx) return;
      ctx.reset();
      ctx.scale(2, 2);
      TIPS[of].pictures[i](ctx);
    });
  }, [of, i]);
  return <canvas ref={ref} width={TIP.wide * 2} height={TIP.high * 2} style={{ background: TIPS[of].ground }} aria-hidden="true" />;
}

export default function Friend() {
  const name = NAMES.find((n) => window.location.pathname.replace(/\/$/, "").endsWith(`/${n}`)) ?? "hank";
  const Act = ACTS[name];
  const { why, helps, ask, from } = ADVICE[name];
  useTitle(HEADS[name].title);
  useGround(LOOK[name].ground);
  const [sends, setSends] = useState(false);
  useEffect(() => setSends(canSend()), []);
  return (
    <div className="k f">
      <main>
        <section className={`k-habit k-${name} f-top`}>
          <SiteHeader />
          <div className="f-text">
            <h1>{DOES[name]}</h1>
            <p>Does yours? Find out in three&nbsp;nights.</p>
            <div className="f-go">
              <PlayLink of={name} />
              <Later of={name} />
            </div>
          </div>
          <Act />
        </section>
        <section className="f-helps">
          <p className="f-why">{why}</p>
          <h2>What helps</h2>
          <ol>
            {helps.map(([title, text], i) => (
              <li key={title}>
                <Tip of={name} i={i} />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="f-keep">
            <button type="button" className="f-quiet" onClick={() => void tipsPicture(name).then(sendPicture)}>{sends ? "Send" : "Save"} these as a picture</button>
            {name === "deb" && <a className="f-quiet" href={href("b-and-d")}>Six pages to print for b and&nbsp;d</a>}
          </div>
          {ask && <p className="f-ask">{ask}</p>}
          <p className="f-from">From {from.map(([source, url]) => <a key={url} href={url}>{source}</a>)}</p>
        </section>
        <section className="f-try" data-of={name}>
          <h2>Try a puzzle</h2>
          <Puzzle of={name} />
          <div className="f-play">
            <p>FiveStudy Kids is ten minutes of these a night: math, reading and writing for ages 4&nbsp;to&nbsp;8. After three nights, Nora tells you how often yours {YOURS[name]}.</p>
            <PlayLink of={name} />
          </div>
        </section>
        <nav className="f-others" aria-label="More from Nora's friends">
          {NAMES.filter((n) => n !== name).map((n) => (
            <a key={n} href={href(n)}>
              <BeadBuddy who={LOOK[n].who} />
              <span>{DOES[n]}</span>
              <ArrowRight aria-hidden="true" />
            </a>
          ))}
          <a href={href("which")}>
            <BeadBuddy who="nora" wool={WOOL} />
            <span>Which one is&nbsp;yours?</span>
            <ArrowRight aria-hidden="true" />
          </a>
          <a href={`${href("color")}#${name}/${PAGE[name][0]}`}>
            <BeadBuddy who={LOOK[name].who} />
            <span>Find {nameOf(LOOK[name].who)} in a page {PAGE[name][1]}.</span>
            <ArrowRight aria-hidden="true" />
          </a>
          <a href={`${href("make")}#${name}`}>
            <BeadBuddy who={LOOK[name].who} />
            <span>Make {nameOf(LOOK[name].who)} out of&nbsp;beads.</span>
            <ArrowRight aria-hidden="true" />
          </a>
          <Hill />
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}
