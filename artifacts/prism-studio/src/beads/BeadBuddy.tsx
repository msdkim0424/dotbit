import React, { useEffect, useRef } from "react";
import { SPECIES_META, SPRITE_COLS, SPRITE_ROWS } from "./species";
import type { SpeciesKey } from "../lib/types";
import { buddyBeads } from "./buddy";
import { beadReady, paintBeads } from "./paint";

/** Room around a buddy, in beads, for its outline and its shadow. */
const ROOM = 1.2;

/** A buddy made of beads, standing still. */
export function BeadBuddy({ species, shut, className }: { species: SpeciesKey; shut?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const ctx = canvas.getContext("2d");
      const w = canvas.clientWidth;
      if (!ctx || !w) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      const bead = w / (SPRITE_COLS + ROOM);
      paintBeads(ctx, buddyBeads(species, bead * 0.3, bead * 0.3, bead * SPRITE_COLS, { shut }), scale);
    };
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    void beadReady().then(draw);
    return () => watch.disconnect();
  }, [species, shut]);
  return (
    <canvas ref={ref} role="img" aria-label={SPECIES_META[species].label} className={className}
      style={{ aspectRatio: `${SPRITE_COLS + ROOM} / ${SPRITE_ROWS + ROOM}` }} />
  );
}
