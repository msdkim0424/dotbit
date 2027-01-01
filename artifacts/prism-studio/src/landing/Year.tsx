// /2027: it is the year of the sheep, and nobody has told the sheep. Whoever does wakes her, and then it rains beads. They can
// send her on with their name in the link: behind the #, which a browser keeps to itself, so the server never gets it.
// /2027-ko is the same card in Korean. A link shows one title and one picture to everybody, so each language has its own page.
import React, { useEffect, useRef, useState } from "react";
import { Share } from "lucide-react";
import { EVERYONE, isCalm } from "../beads/buddy";
import { LiveBuddy, type Mood } from "../beads/LiveBuddy";
import { WOOL_COLORS } from "../beads/wool";
import { Hill } from "../components/Hill";
import { GROUND, useGround } from "../lib/ground";
import { useSend } from "../lib/send";
import { playPop, playSuccessFanfare, playWoken } from "../lib/sfx";
import { HEADS } from "../pages";
import { sendPicture } from "../parent/picture";
import { nameIn, WORDS, yearLink, yearPage } from "./card";
import { cardPicture } from "./cardPicture";
import { RED, WOOL } from "./coat";
import { Rain, STEEP } from "./Rain";
import { href, PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import "./landing.css";
import "./korean.css";
import "./make.css";
import "./which.css";
import "./year.css";

const base = import.meta.env.BASE_URL;
/** How long they all jump for joy, when she wakes up and when somebody taps her after that. */
const JOY = [5200, 1500];

/** The children who play on this device: a card is mostly from them. */
function names(and: string): string {
  try {
    const { children } = JSON.parse(localStorage.getItem("dotbit:device:v2")!) as { children: { name: string }[] };
    return children.map(({ name }) => name).join(and);
  } catch {
    return "";
  }
}

export default function Year() {
  const page = yearPage(window.location.pathname);
  const say = WORDS[page];
  const [wool, rain] = say.red ? [RED, RED] : [WOOL, WOOL_COLORS];
  const [from] = useState(() => nameIn(window.location.hash));
  const [name, setName] = useState(() => names(say.and));
  /** How often it has rained beads. After the first time she knows. */
  const [pours, setPours] = useState(0);
  const [joy, setJoy] = useState(false);
  /** How many of her friends have come to see. */
  const [here, setHere] = useState(isCalm() ? 4 : 0);
  const { copied, send } = useSend();
  const heading = useRef<HTMLHeadingElement | null>(null);
  const nora = useRef<HTMLDivElement | null>(null);
  const hill = useRef<HTMLDivElement | null>(null);
  const told = pours > 0;
  const happy = say.happyLines.join(" ");
  const awake: Mood = joy ? "celebrating" : "idle";
  useTitle(HEADS[page].title);
  useGround(told ? GROUND.sun : GROUND.night);

  useEffect(() => {
    if (here === EVERYONE.length) return;
    const t = setTimeout(() => setHere(here + 1), here ? 330 : 700);
    return () => clearTimeout(t);
  }, [here]);
  useEffect(() => {
    if (!pours) return;
    if (pours === 1) heading.current?.focus({ preventScroll: true });
    setJoy(true);
    const t = setTimeout(() => setJoy(false), JOY[pours === 1 ? 0 : 1]);
    return () => clearTimeout(t);
  }, [pours]);

  function tap() {
    if (told) playPop();
    else {
      playWoken();
      playSuccessFanfare();
    }
    setPours(pours + 1);
  }

  return (
    <div className="k y" lang={say.lang} data-told={told || undefined}>
      {say.lang === "ko" && <link rel="preload" as="font" type="font/woff2" crossOrigin="" href={`${base}fonts/jua-korean.woff2`} />}
      <main>
        <section className="y-top">
          <SiteHeader>
            <a href={href(say.other[0]) + window.location.hash} lang={WORDS[say.other[0]].lang}>{say.other[1]}</a>
          </SiteHeader>
          <div className="w-stack y-text">
            <div data-now={!told || undefined}>
              <h1><span>{from ? from + say.sent : say.title}</span></h1>
              <p><span>{from ? say.sentText : say.text}</span></p>
              {/* The build doesn't know who a link is from. This puts the name in while the page is being read, before anything shows. */}
              {import.meta.env.SSR && <script dangerouslySetInnerHTML={{ __html: `(function () {
                var from = (${nameIn})(location.hash), p = document.currentScript.previousElementSibling;
                if (!from) return;
                p.previousElementSibling.firstChild.textContent = from + ${JSON.stringify(say.sent)};
                p.firstChild.textContent = ${JSON.stringify(say.sentText)};
              })()` }} />}
              <button type="button" className="key key-act k-play" onClick={tap}>{say.tell}</button>
            </div>
            <div data-now={told || undefined}>
              <h1 ref={heading} tabIndex={-1}><span>{happy}</span></h1>
              <p><span>{from ? say.from(from) : say.knows}</span></p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(say.message, yearLink(page, name));
                }}
              >
                <label>
                  {say.name}
                  <input value={name} placeholder={say.yours} maxLength={28} autoComplete="off" enterKeyHint="send" onChange={(e) => setName(e.target.value)} />
                </label>
                <button type="submit" className="key key-act">
                  <Share aria-hidden="true" />
                  {copied ? say.copied : say.send}
                </button>
              </form>
              <div className="y-or">
                <small>{say.promise}</small>
                <button type="button" className="w-more" onClick={() => void cardPicture(page, nameIn(`#${encodeURIComponent(name)}`), wool, rain).then(sendPicture)}>
                  {say.picture}
                </button>
              </div>
            </div>
          </div>
          <div ref={nora} className="y-nora">
            <LiveBuddy first={say.red ? "nora-red" : "nora-asleep"} who="nora" wool={wool} mood={told ? awake : "asleep"} snore={3.6} room={1.4}
              seats={EVERYONE.length} friends={EVERYONE.slice(0, here).map((species) => ({ species, mood: awake }))} />
            <button type="button" onClick={tap} aria-label={told ? happy : say.wake} />
          </div>
          <div ref={hill} className="y-hill">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d={`M0 ${STEEP * 100}Q50 ${STEEP * -100} 100 ${STEEP * 100}V100H0Z`} />
            </svg>
          </div>
          <Rain pours={pours} colors={rain} hill={hill} nora={nora} />
        </section>
        <section className="m-end">
          <h2>{say.end}</h2>
          <p>{say.endText}</p>
          <PlayLink>{say.play}</PlayLink>
          <div className="m-sleeper">
            <LiveBuddy who="nora" wool={wool} mood="asleep" room={0.5} friends={EVERYONE.map((species) => ({ species, mood: "asleep" as const }))} />
          </div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
