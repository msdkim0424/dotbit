import React, { useEffect, useRef, useState } from "react";

/**
 * A hold finishes while the finger is still down, and the screen under it changes. Lifting the finger would
 * then tap whatever just appeared there (a mouse keeps its click on the old button; a touch does not).
 * So the release of that pointer, and the click it makes, are eaten.
 */
function swallowRelease(pointerId: number) {
  const eat = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const stop = () => {
    window.removeEventListener("click", eat, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", up, true);
    window.removeEventListener("pointerdown", stop, true);
    clearTimeout(safety);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    e.stopPropagation();
    // The release's own click comes straight after; nothing waits longer than this.
    clearTimeout(safety);
    safety = setTimeout(stop, 600);
  };
  window.addEventListener("click", eat, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
  // Every new tap starts with a pointerdown; the lifted finger's click doesn't. So a new tap ends the eating.
  window.addEventListener("pointerdown", stop, true);
  let safety = setTimeout(stop, 15000);
}

const HOLD_MS = 1200;

/**
 * For grown-ups: press and hold, so a child tapping around doesn't leave the session or open the parent page.
 * It fills up while held, and says what to do when it was only tapped. Keyboard users can press Enter.
 */
export function HoldButton({ label, onDone, className = "" }: { label: string; onDone: () => void; className?: string }) {
  const [state, setState] = useState<"holding" | "tapped" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const release = () => {
    if (state !== "holding") return;
    clearTimeout(timer.current);
    setState("tapped");
    timer.current = setTimeout(() => setState(null), 2000);
  };
  const saysHold = /hold/i.test(label);
  return (
    <button type="button" className={`key hold-key ${className}`} data-state={state} aria-label={saysHold ? label : `${label}. Press and hold.`}
      style={{ "--hold": `${HOLD_MS}ms` } as React.CSSProperties}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const { pointerId } = e;
        e.currentTarget.setPointerCapture?.(pointerId);
        clearTimeout(timer.current);
        setState("holding");
        timer.current = setTimeout(() => {
          setState(null);
          navigator.vibrate?.(12);
          swallowRelease(pointerId);
          onDone();
        }, HOLD_MS);
      }}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onDone();
      }}>
      {/* Both are always there, so the button never changes size. */}
      <span data-off={(state === "tapped" && !saysHold) || undefined}>{label}</span>
      {!saysHold && <span data-off={state !== "tapped" || undefined}>Press and hold</span>}
    </button>
  );
}
