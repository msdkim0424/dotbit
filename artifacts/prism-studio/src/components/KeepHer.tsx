// On "Who's playing?" inside Instagram, TikTok and the like: nobody finds Nora in there the next evening (lib/outside.ts).
import React from "react";
import type { HabitOf } from "../landing/friends";
import { href } from "../landing/site";
import { inAnotherApp, wayOut } from "../lib/outside";

export function KeepHer({ of }: { of: HabitOf | null }) {
  if (!inAnotherApp()) return null;
  const out = wayOut(new URL(href("play") + (of ? `#${of}` : ""), window.location.href).href);
  return (
    <p className="keep">
      {out ? <><a href={out}>Open it in your browser</a> to find Nora again tomorrow.</> : <>To find Nora again tomorrow, press <b>⋯</b> and <b>Open in browser</b>.</>}
    </p>
  );
}
