import React from "react";
import { SESSION_PLAN, type Strand } from "../session/engine";

export const STRAND_COLOR: Record<Strand, string> = { math: "var(--color-blue)", read: "var(--color-coral)", write: "var(--color-mint)" };

/**
 * A night on a string: one bead for each puzzle, in the order they come. The first `done` have their colour, and
 * the next one is white until the night is `over`. `delay` strings them one after another.
 */
export function BeadString({ done, over, className = "", delay = 0 }: { done: number; over?: boolean; className?: string; delay?: number }) {
  return (
    <div className={`string ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 0Q50 200 100 0" />
      </svg>
      {SESSION_PLAN.map((strand, i) => {
        const t = (i + 0.5) / SESSION_PLAN.length;
        const color = i < done ? STRAND_COLOR[strand] : i === done && !over ? "#fff" : undefined;
        return (
          <i key={i} className={`bead ${color ? "" : "string-later"}`}
            style={{ "--t": t, "--drop": 4 * t * (1 - t), backgroundColor: color, transitionDelay: `${i * delay}ms` } as React.CSSProperties} />
        );
      })}
    </div>
  );
}
