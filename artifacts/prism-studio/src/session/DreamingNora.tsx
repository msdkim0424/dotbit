import React, { useState } from "react";
import { isCalm } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { DotPicture } from "./DotPicture";
import type { Dream } from "./dream";
import { say, unlockAudio } from "./voice";
import "./dream.css";

/** Nora. Once she is asleep, a bubble floats up from her with what she dreams about. Pressing it says the word, sleepily. */
export function DreamingNora({ dream, onBreath, ...nora }: Omit<React.ComponentProps<typeof LiveBuddy>, "who"> & { dream?: Dream }) {
  const [snored, setSnored] = useState(isCalm);
  return (
    <div className="dreamer" data-dream={!!dream || undefined}>
      <LiveBuddy who="nora" {...nora}
        onBreath={() => {
          setSnored(true);
          onBreath?.();
        }} />
      {dream && snored && nora.mood === "asleep" && (
        <>
          <i className="dream-breath" />
          <button type="button" className="dream" aria-label={`Nora dreams about: ${dream.text}`}
            onClick={() => {
              unlockAudio();
              void say(dream.text, { rate: 0.5 });
            }}>
            <DotPicture picture={dream.picture} className="dream-picture" />
          </button>
        </>
      )}
    </div>
  );
}
