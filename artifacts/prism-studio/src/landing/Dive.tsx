// /dream: what do sheep dream about? Scrolling goes down into it, one dream inside the other. Nora gets a bead for every dream,
// so there is another lamb after each 25, and there is an end, for whoever gets there.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Share } from "lucide-react";
import { stillPose } from "../beads/acting";
import { EVERYONE, isCalm } from "../beads/buddy";
import { beadReady } from "../beads/paint";
import { flock, WOOL_COLORS } from "../beads/wool";
import { setGround } from "../lib/ground";
import { HEADS, SITE } from "../pages";
import { href, useTitle } from "./site";
import { type Dream, Depths, WORLDS } from "./worlds";
import "./dive.css";

export const LAST = 100;
/** How far to scroll for one dream, in heights of the screen. */
const STEP = 0.8;
/** How much it hurries from one dream to the next: 1 would stop at each. */
const HURRY = 0.7;
/** How far into a bubble its colour gets to the top of a phone, and to the bar above it. */
const FILLS = 0.87;

/** A bead for every dream. */
const BEADS = Array.from({ length: LAST }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5) + Math.floor(i / 25)) % 5]);

const FRIENDS = [
  [["And Hank?"], ["And Viv?"], ["And Deb?"], ["And Jeff?"]],
  // What each of them always does (Habits.tsx)
  [["Hank always", "starts from one."], ["Viv only reads", "the first letter."], ["Deb mixes up", "b and d."], ["Jeff guesses", "before he counts."]],
  [["“1, 2, 3, 4…”"], ["“D… Dog!”"], ["“Deb. Or bed?”"], ["“100 dreams!”"]],
];
const NORA: Record<number, string[]> = {
  0: ["What do sheep", "dream about?"],
  5: ["Nora again.", "Five more beads."],
  10: ["Still asleep."],
  15: ["Shh."],
  20: ["Five more, and", "her coat is full."],
  25: ["25 beads", "make a lamb."],
  30: ["Shouldn't you be", "in bed too?"],
  50: ["Half way."],
  75: ["Nora will get up", "before you do."],
  95: ["One more time", "round."],
};

/** What dream number `n` looks like. */
export function dreamAt(n: number): Dream {
  if (n >= LAST) return { words: ["The end.", "Good night."], ...flock(BEADS), friends: ASLEEP, last: true };
  const who = n % WORLDS.length;
  if (who) return { words: FRIENDS[Math.floor(n / WORLDS.length) % FRIENDS.length][who - 1] };
  return { words: NORA[n] ?? [`${n} dreams.`], ...flock(BEADS.slice(0, n)) };
}
const ASLEEP = EVERYONE.map((species) => ({ species, pose: stillPose({ mood: "asleep", snore: 0 }) }));

const depthAt = (scrolled: number) => {
  const n = Math.min(LAST, Math.max(0, scrolled));
  const p = n % 1;
  return Math.floor(n) + p - (HURRY / (Math.PI * 2)) * Math.sin(p * Math.PI * 2);
};
const deepWords = (n: number) => `${n} dream${n === 1 ? "" : "s"} deep`;

export default function Dive() {
  useTitle(HEADS.dream.title);
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [n, setN] = useState(0);
  const [sky, setSky] = useState(WORLDS[0].ground);
  const calm = useMemo(isCalm, []);

  useEffect(() => {
    // It always starts awake.
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const depths = new Depths();
    let running = 0;
    let shown = 0;
    let before = 0;
    const draw = (now: number) => {
      running = requestAnimationFrame(draw);
      const dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      const step = window.innerHeight * STEP;
      const scrolled = window.scrollY / step;
      // A mouse wheel comes in jumps. This makes one move of them.
      shown = calm ? Math.round(scrolled) : shown + (scrolled - shown) * (1 - Math.exp(-dt * 14));
      if (Math.abs(scrolled - shown) < 1e-4) shown = scrolled;
      const deep = calm ? Math.min(LAST, shown) : depthAt(shown);
      setN(Math.round(deep));
      setSky(WORLDS[Math.floor(deep + 1 - FILLS) % WORLDS.length].ground);

      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const [width, height] = [Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale)];
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      if (width && height) depths.draw(ctx, width, height, deep, calm ? 0 : (now / 1000) * 60, dreamAt);
    };
    let gone = false;
    void Promise.all([beadReady(), document.fonts.load("800 100px Gabarito")]).then(() => {
      if (!gone) running = requestAnimationFrame(draw);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(running);
      history.scrollRestoration = "auto";
    };
  }, [calm]);

  useEffect(() => setGround(sky), [sky]);

  async function send() {
    const url = `${SITE}dream/`;
    const text = n < LAST ? `I'm ${deepWords(n)} in the head of a sheep. How far can you get?` : `I got to the end of what sheep dream about. It's ${deepWords(n)}.`;
    try {
      if (navigator.share) return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
    } catch {
      // They closed the sheet.
    }
  }
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const wait = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(wait);
  }, [copied]);

  return (
    <main className="dive" style={{ height: `calc(${LAST * STEP * 100}vh + 100vh)` }}>
      <h1 className="sr-only">What do sheep dream about?</h1>
      <canvas ref={ref} role="img" aria-label="Nora the sheep, asleep. In her dream Hank is asleep, and he is dreaming too." />
      <div className="dive-foot">
        {n ? (
          <button type="button" aria-label={`${deepWords(n)}. Send this to someone`} onClick={() => void send()}>
            {copied ? "Copied" : deepWords(n)}
            <Share aria-hidden="true" />
          </button>
        ) : (
          <button type="button" onClick={() => window.scrollTo({ top: window.innerHeight * STEP, behavior: calm ? "auto" : "smooth" })}>
            Scroll into her dream
            <ArrowDown aria-hidden="true" />
          </button>
        )}
        <a href={href("")}>
          <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="48" height="48" />
          <span>
            <strong>FiveStudy Kids</strong>
            Ten minutes a night, ages 4 to 8
          </span>
        </a>
      </div>
    </main>
  );
}
