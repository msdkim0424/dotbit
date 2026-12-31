// /which: four things a parent says every day. Every answer puts a bead under the friend who would do that too, and the
// one highest up is yours. Nothing is kept. /a-hank, /a-viv, /a-deb and /a-jeff are this page too: what someone else got is
// in the picture and the title of the link they sent (pages.ts).
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Share } from "lucide-react";
import { isCalm } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { sleepers } from "../beads/cast";
import { Hill } from "../components/Hill";
import { GROUND, useGround } from "../lib/ground";
import { useSend } from "../lib/send";
import { HEADS, SITE } from "../pages";
import { sendPicture } from "../parent/picture";
import { type HabitOf, LOOK, NAMES } from "./Habits";
import { WOOL } from "./coat";
import { href, PlayLink, SiteFooter, SiteHeader, useTitle } from "./site";
import { about, named, result, SCENES, yours } from "./scenes";
import { whichPicture } from "./whichPicture";
import "./landing.css";
import "./make.css";
import "./which.css";

/** How long an answer stays lit, while its friend goes up. */
const LIT_MS = 700;

export default function Which() {
  const [picks, setPicks] = useState<HabitOf[]>([]);
  /** The scene that is up. After the last one: what they got. */
  const [at, setAt] = useState(0);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const { copied, send } = useSend();
  const done = at === SCENES.length;
  const who = done ? yours(picks) : [];
  /** The answer that is lit now. */
  const lit = picks.length > at ? picks[at] : null;
  useTitle(HEADS.which.title);
  useGround(who.length === 1 || who.length === 2 ? LOOK[who[0]].ground : GROUND.sky);
  useEffect(() => {
    if (picks.length <= at) return;
    const wait = setTimeout(() => setAt(picks.length), isCalm() ? 250 : LIT_MS);
    return () => clearTimeout(wait);
  }, [picks, at]);
  useEffect(() => {
    if (done) heading.current?.focus({ preventScroll: true });
  }, [done]);

  function again() {
    setPicks([]);
    setAt(0);
  }
  const looksAt = lit ?? (who.length === 1 ? who[0] : null);
  return (
    <div className="k m w">
      <main>
        <section className="w-top">
          <SiteHeader>
            {done ? <button type="button" onClick={again}>Do it again</button> : <span>{at + 1} of {SCENES.length}</span>}
          </SiteHeader>
          <div className="w-stack w-text">
            <div className="w-quiz" data-now={!done || undefined}>
              <h1>Which one is&nbsp;yours?</h1>
              <LiveBuddy first who="nora" wool={WOOL} mood={lit ? "celebrating" : "idle"} watch={{ x: 0.8, y: 0.2 }} />
              <div className="w-stack w-says" aria-live="polite">
                {SCENES.map(({ say }, i) => <p key={say} data-now={i === at || undefined}>You say <b>“{say}”</b> And&nbsp;then?</p>)}
              </div>
              <div className="w-stack w-keys">
                {SCENES.map(({ say, then }, i) => (
                  <div key={say} role="group" aria-label={say} data-now={i === at || undefined}>
                    {then.map(([friend, does]) => (
                      <button key={friend} type="button" className="key" data-lit={(i === at && friend === lit) || undefined}
                        onClick={() => picks.length === at && setPicks([...picks, friend])}>
                        {does}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            {done && (
              <div className="w-yours" data-now>
                <h1 ref={heading} tabIndex={-1}>{result(who, "You").join(" ")}</h1>
                <p>{about(who).map((line) => <span key={line}>{line}</span>)}</p>
                <div>
                  <button type="button" className="key key-act k-play"
                    onClick={() => void send(`${result(who, "We").join(" ")} Which one is yours?`, SITE + (who.length === 1 ? `a-${who[0]}/` : "which/"))}>
                    <Share aria-hidden="true" />
                    {copied ? "Copied" : "Send it"}
                  </button>
                  <button type="button" className="w-more" onClick={() => void whichPicture(who).then(sendPicture)}>As a picture</button>
                </div>
                {who.length < 3 && who.map((one) => (
                  <a key={one} href={href(one)} className="w-more">What helps a {named(one)} <ArrowRight aria-hidden="true" /></a>
                ))}
              </div>
            )}
          </div>
          <div className="w-stage">
            {NAMES.map((name, i) => {
              const beads = picks.filter((p) => p === name).length;
              const up = name === lit || who.includes(name);
              return (
                <div key={name} className={`w-${name}`} style={{ "--n": beads } as React.CSSProperties}>
                  <LiveBuddy first who={LOOK[name].who} mood={up ? "celebrating" : "idle"}
                    watch={up ? undefined : looksAt ? { x: Math.sign(NAMES.indexOf(looksAt) - i) * 0.9, y: -0.3 } : { x: 0, y: -0.9 }} />
                  {SCENES.map(({ say }, n) => <i key={say} className="bead" data-in={n < beads || undefined} style={{ "--at": n } as React.CSSProperties} />)}
                  <b>{named(name)}</b>
                </div>
              );
            })}
          </div>
        </section>
        <section className="m-end">
          <h2>Nora can tell them&nbsp;apart.</h2>
          <p>She plays ten minutes of math, reading and writing with your child every night, and each hint fits the mistake. After a few nights, your page says which friend your child is a bit&nbsp;like.</p>
          <PlayLink />
          <div className="m-sleeper">
            <LiveBuddy who="nora" wool={WOOL} mood="asleep" room={0.5} friends={sleepers(4, "pip").map((species) => ({ species, mood: "asleep" as const }))} />
          </div>
          <Hill />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
