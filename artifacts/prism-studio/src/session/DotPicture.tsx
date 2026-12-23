import React, { useEffect, useRef } from "react";

const DOTS = 30;
const CELL = 8;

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

/** A picture redrawn as dots, so words live in the same world as the buddies. */
export function DotPicture({ picture, label, className }: { picture: string; label?: string; className: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const out = ref.current?.getContext("2d");
    if (!out) return;
    const side = DOTS * CELL;
    const src = document.createElement("canvas");
    src.width = src.height = side;
    const ctx = src.getContext("2d", { willReadFrequently: true });
    const drawn = drawEmoji(picture);
    if (!ctx || !drawn) return;
    // Fit the shape itself, not the font's box: emoji overhang their boxes differently on every device.
    const { canvas, x, y, w, h } = drawn;
    const fit = side / Math.max(w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, x, y, w, h, (side - w * fit) / 2, (side - h * fit) / 2, w * fit, h * fit);
    const { data } = ctx.getImageData(0, 0, side, side);
    const k = out.canvas.width / side;
    out.clearRect(0, 0, out.canvas.width, out.canvas.height);
    for (let r = 0; r < DOTS; r++) {
      for (let c = 0; c < DOTS; c++) {
        let R = 0, G = 0, B = 0, A = 0;
        for (let y = 0; y < CELL; y++) {
          for (let x = 0; x < CELL; x++) {
            const i = ((r * CELL + y) * side + c * CELL + x) * 4;
            const a = data[i + 3];
            R += data[i] * a; G += data[i + 1] * a; B += data[i + 2] * a; A += a;
          }
        }
        if (A / (CELL * CELL) < 90) continue;
        out.fillStyle = `rgb(${R / A}, ${G / A}, ${B / A})`;
        out.beginPath();
        out.arc((c + 0.5) * CELL * k, (r + 0.5) * CELL * k, CELL * 0.47 * k, 0, Math.PI * 2);
        out.fill();
      }
    }
  }, [picture]);
  return (
    <canvas ref={ref} width={DOTS * CELL * 2} height={DOTS * CELL * 2} className={className}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
  );
}
