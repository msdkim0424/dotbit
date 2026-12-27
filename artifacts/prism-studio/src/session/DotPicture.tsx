import React, { useEffect, useRef } from "react";
import { SNUG } from "../beads/buddy";
import { beadReady, paintBeads, type Spot } from "../beads/paint";

/** Beads across a picture, as many as across a buddy. Fewer and a pig stops looking like a pig; more and they are too small to see. */
const BEADS = 26;
const CELL = 10;
const SIDE = BEADS * CELL;
/** Room around the picture for the edge of its outer beads and their shadow. */
const ROOM = CELL * 0.7;

function drawEmoji(picture: string) {
  const size = 400;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.font = '200px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(picture, size / 2, size / 2);
  const { data } = ctx.getImageData(0, 0, size, size);
  let left = size, top = size, right = -1, bottom = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] < 40) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return right < 0 ? null : { canvas, x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

// Reading an emoji's colours is the slow part, and the same few pictures come back all night.
const known = new Map<string, Spot[]>();
function beadsOf(picture: string): Spot[] {
  const before = known.get(picture);
  if (before) return before;
  const src = document.createElement("canvas");
  src.width = src.height = SIDE;
  const ctx = src.getContext("2d", { willReadFrequently: true });
  const drawn = drawEmoji(picture);
  if (!ctx || !drawn) return [];
  // Fit the shape itself, not the font's box: emoji overhang their boxes differently on every device.
  const { canvas, x, y, w, h } = drawn;
  const fit = SIDE / Math.max(w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, x, y, w, h, (SIDE - w * fit) / 2, (SIDE - h * fit) / 2, w * fit, h * fit);
  const { data } = ctx.getImageData(0, 0, SIDE, SIDE);
  const spots: Spot[] = [];
  for (let r = 0; r < BEADS; r++) {
    for (let c = 0; c < BEADS; c++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let y = 0; y < CELL; y++) {
        for (let x = 0; x < CELL; x++) {
          const i = ((r * CELL + y) * SIDE + c * CELL + x) * 4;
          const a = data[i + 3];
          R += data[i] * a; G += data[i + 1] * a; B += data[i + 2] * a; A += a;
        }
      }
      if (A / (CELL * CELL) < 105) continue;
      spots.push({ x: ROOM / 2 + (c + 0.5) * CELL, y: ROOM / 2 + (r + 0.5) * CELL, r: CELL * SNUG, as: "dot", color: `rgb(${R / A}, ${G / A}, ${B / A})` });
    }
  }
  known.set(picture, spots);
  return spots;
}

/** A picture made of beads, so words live in the same world as the buddies. */
export function DotPicture({ picture, label, className }: { picture: string; label?: string; className: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let live = true;
    void beadReady().then(() => {
      const out = live && ref.current?.getContext("2d");
      if (!out) return;
      out.clearRect(0, 0, out.canvas.width, out.canvas.height);
      paintBeads(out, beadsOf(picture), out.canvas.width / (SIDE + ROOM));
    });
    return () => {
      live = false;
    };
  }, [picture]);
  return (
    <canvas ref={ref} width={SIDE * 2} height={SIDE * 2} className={className}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
  );
}
