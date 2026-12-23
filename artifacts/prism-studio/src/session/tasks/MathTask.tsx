import React, { useEffect, useMemo, useRef, useState } from "react";
import type { TokenKey } from "../../lib/supabase";
import { PixelToken } from "../../components/DotBitCreature";
import { playTapSound } from "../../lib/sfx";
import { diagnoseAdd, diagnoseCount, type Item, type Tap } from "../engine";
import { pause, say } from "../voice";
import { canAnswer, type TaskProps } from "./shared";

type MathItem = Extract<Item, { kind: "count" | "add" }>;
const TOKENS: TokenKey[] = ["apple", "star", "dino", "rocket"];

export function MathTask({ item, phase, onAnswer, onShown }: TaskProps<MathItem>) {
  const a = item.kind === "count" ? item.n : item.a;
  const b = item.kind === "count" ? 0 : item.b;
  const covered = item.skill === "add-cover";
  const [taps, setTaps] = useState<Tap[]>([]);
  const [showing, setShowing] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const [again, setAgain] = useState<string | null>(null);
  const big = useMemo(() => window.matchMedia("(min-width: 700px) and (min-height: 800px)").matches, []);
  const since = useRef(Date.now());
  const token = useMemo(() => TOKENS[(a * 3 + b) % TOKENS.length], [a, b]);
  // A loose scatter, so the child has to keep track of which ones they've counted.
  const nudge = useMemo(
    () => Array.from({ length: 10 }, () => [Math.random() * 14 - 7, Math.random() * 14 - 7]),
    []
  );

  useEffect(() => {
    if (phase === "retry" || phase === "show" || phase === "final") {
      setTaps([]);
      setShowing(0);
      since.current = Date.now();
    }
    if (phase !== "together") return;
    let live = true;
    void (async () => {
      setTaps([]);
      for (let n = 1; n <= a + b && live; n++) {
        setShowing(n);
        playTapSound(n - 1);
        await say(String(n), { rate: 1 });
        await pause(120);
      }
      await pause(500);
      if (live) onShown();
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function tap(group: "a" | "b", index: number) {
    if (!canAnswer(phase)) return;
    const seen = taps.some((t) => t.group === group && t.index === index);
    // Counting one twice is worth noticing, so it wiggles and is remembered rather than un-counted.
    if (seen) {
      setAgain(`${group}${index}`);
      setTimeout(() => setAgain(null), 540);
    }
    playTapSound(taps.length);
    setTaps([...taps, { group, index }]);
  }

  function answer(n: number) {
    if (!canAnswer(phase)) return;
    const ms = Date.now() - since.current;
    const d = item.kind === "count" ? diagnoseCount(a, taps, n, ms) : diagnoseAdd({ a, b, covered }, taps, n, ms);
    if (!d.correct) {
      setWrong(n);
      setTimeout(() => setWrong(null), 700);
    }
    onAnswer(d);
  }

  function thing(group: "a" | "b", index: number) {
    const order = group === "a" ? index + 1 : a + index + 1;
    const shown = phase === "together" && order <= showing;
    const on = shown || taps.some((t) => t.group === group && t.index === index);
    const [x, y] = item.kind === "count" ? nudge[index] : [0, 0];
    return (
      <span key={`${group}${index}`} style={{ transform: `translate(${x}px, ${y}px)` }}>
        <button type="button" data-thing={`${group}${index}`} aria-pressed={on} aria-label={on ? "Counted" : "Touch to count"}
          onClick={() => tap(group, index)}
          className={`key counter session-counter ${on ? "counter-on" : ""} ${again === `${group}${index}` ? "anim-shake" : ""}`}>
          <PixelToken token={token} size={big ? 62 : 40} />
          {shown && (
            <span className="anim-pop absolute -top-2 -right-2 w-8 h-8 rounded-full bg-ink text-white text-[17px] font-black flex items-center justify-center">
              {order}
            </span>
          )}
        </button>
      </span>
    );
  }

  const group = (g: "a" | "b", n: number) => (
    <div className="flex flex-wrap justify-center content-center gap-3 sm:gap-4">{Array.from({ length: n }, (_, i) => thing(g, i))}</div>
  );
  const lifted = phase === "together";

  return (
    <>
      <div className="tray flex-1 min-h-[230px] p-5 flex items-center justify-center">
        {item.kind === "count" ? (
          <div className="max-w-[440px] sm:max-w-[600px]">{group("a", a)}</div>
        ) : (
          <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
            {covered && !lifted ? (
              <div className="justify-self-center session-cup stage" role="img" aria-label={`${a} hiding under a cup`}>
                <span className="text-white text-[64px] sm:text-[88px] font-black leading-none">{a}</span>
              </div>
            ) : (
              group("a", a)
            )}
            <span aria-hidden="true" className="text-[44px] font-black leading-none">+</span>
            {group("b", b)}
          </div>
        )}
      </div>
      <div className="grid grid-cols-5 gap-2.5 pb-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" data-answer={n} disabled={!canAnswer(phase)} onClick={() => answer(n)}
            className={`key session-key text-[30px] font-black tabular-nums ${wrong === n ? "key-wrong anim-shake" : "key-white"}`}>
            {n}
          </button>
        ))}
      </div>
    </>
  );
}
