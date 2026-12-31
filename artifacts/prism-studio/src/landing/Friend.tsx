// /hank, /viv, /deb and /jeff: what this friend always does, what helps a child who does it too, and a puzzle to try.
import React from "react";
import { ArrowRight } from "lucide-react";
import { BeadBuddy } from "../beads/BeadBuddy";
import { nameOf } from "../beads/cast";
import { Hill } from "../components/Hill";
import { useGround } from "../lib/ground";
import { HEADS } from "../pages";
import { ADVICE } from "./friends";
import { type HabitOf, HABITS, LOOK, NAMES } from "./Habits";
import type { Level } from "./hidden";
import { WOOL } from "./coat";
import { Puzzle } from "./Puzzle";
import { href, PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import "./landing.css";
import "./friend.css";

/** The page to colour where a child finds them: what is on the beads, and what a parent calls it. */
const PAGE: Record<HabitOf, [level: Level, called: string]> = {
  hank: ["adding", "of adding"],
  viv: ["b-or-d", "of letters"],
  deb: ["b-or-d", "of b and\u00a0d"],
  jeff: ["numbers", "of numbers"],
};

export default function Friend() {
  const name = NAMES.find((n) => window.location.pathname.replace(/\/$/, "").endsWith(`/${n}`)) ?? "hank";
  const { habit, Act } = HABITS[name];
  const { why, helps, ask, from } = ADVICE[name];
  useTitle(HEADS[name].title);
  useGround(LOOK[name].ground);
  return (
    <div className="k f">
      <main>
        <section className={`k-habit k-${name} f-top`}>
          <SiteHeader />
          <div className="f-text">
            <h1>{habit}</h1>
            <p>{why}</p>
          </div>
          <Act />
        </section>
        <section className="f-helps">
          <h2>What helps</h2>
          <ol>
            {helps.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          {ask && <p className="f-ask">{ask}</p>}
          <p className="f-from">From {from.map(([source, url]) => <a key={url} href={url}>{source}</a>)}</p>
        </section>
        <section className="f-try" data-of={name}>
          <h2>Try a puzzle</h2>
          <Puzzle of={name} />
          <div className="f-play">
            <p>FiveStudy Kids is ten minutes of these a night: math, reading and writing for ages 4&nbsp;to&nbsp;8.</p>
            <PlayLink />
          </div>
        </section>
        <nav className="f-others" aria-label="More from Nora's friends">
          {NAMES.filter((n) => n !== name).map((n) => (
            <a key={n} href={href(n)}>
              <BeadBuddy who={LOOK[n].who} />
              <span>{HABITS[n].habit}</span>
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
