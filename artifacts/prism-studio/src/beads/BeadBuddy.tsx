import React, { useEffect, useRef } from "react";
import { SPECIES_META, SPRITE_COLS, SPRITE_ROWS } from "../components/DotBitCreature";
import type { SpeciesKey } from "../lib/types";
import { buddyBeads } from "./buddy";
import { beadReady, paintBeads } from "./paint";

/** A buddy made of beads, standing still. Its box is 13 by 11 beads with a little room for the shadow. */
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
      paintBeads(ctx, buddyBeads(species, 0, 0, w * (SPRITE_COLS / (SPRITE_COLS + 0.4)), { shut }), scale);
    };
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    void beadReady().then(draw);
    return () => watch.disconnect();
  }, [species, shut]);
  return (
    <canvas ref={ref} role="img" aria-label={SPECIES_META[species].label} className={className}
      style={{ aspectRatio: `${SPRITE_COLS + 0.4} / ${SPRITE_ROWS + 0.4}` }} />
  );
}
