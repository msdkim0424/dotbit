// Draws DOTBIT's app icons (Pip on the night dot-matrix) into public/. No dependencies.
// Run: node artifacts/prism-studio/src/landing/tools/make-icons.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../../../public");

// Pip, copied from SPECIES_META.pip in components/DotBitCreature.tsx (1 body, 2 eye, 3 mouth, 4 accent, 5 sparkle).
const PIP = [
  "......4......",
  "......1......",
  "...1111111...",
  "..111111111..",
  ".11521115211.",
  ".11221112211.",
  ".11111111111.",
  ".14131113141.",
  ".11113331111.",
  "..111111111..",
  "..11.....11..",
];
const BODY = [0x2a, 0xd6, 0x9b];
const GLOW = [0xb4, 0xf7, 0xdc];
const WHITE = [0xff, 0xff, 0xff];
const NIGHT = [0x1b, 0x17, 0x40];
const NIGHT_2 = [0x2b, 0x25, 0x66];

const COLS = 15; // the matrix: one dot of margin either side of the 13-wide sprite
const ROWS = 15;
const TOP = 2; // first sprite row, so the 11-row sprite sits centred with room for the faint matrix

function dotAt(c, r) {
  const sr = r - TOP;
  const sc = c - 1;
  const ch = PIP[sr]?.[sc];
  if (ch === "1") return BODY;
  if (ch === "4") return GLOW;
  if (ch === "5") return WHITE;
  return null; // unlit
}

/**
 * size: pixels. inset: fraction of the side left as plain background around the matrix (maskable safe zone).
 * radius: corner radius as a fraction of the side (0 = full bleed square).
 */
function draw(size, { inset = 0.08, radius = 0 } = {}) {
  const px = new Uint8Array(size * size * 4);
  const S = 4; // supersampling per axis
  const matrix = size * (1 - inset * 2);
  const cell = matrix / COLS;
  const r0 = cell * 0.42;
  const rr = radius * size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const fx = x + (sx + 0.5) / S;
          const fy = y + (sy + 0.5) / S;
          // Rounded tile mask
          if (rr > 0) {
            const cx = Math.min(Math.max(fx, rr), size - rr);
            const cy = Math.min(Math.max(fy, rr), size - rr);
            if ((fx - cx) ** 2 + (fy - cy) ** 2 > rr * rr) continue;
          }
          // Background: night with a soft glow from the top
          const d = Math.hypot((fx - size / 2) / (size * 0.75), fy / (size * 0.95));
          const t = Math.max(0, 1 - d);
          let col = NIGHT.map((v, i) => v + (NIGHT_2[i] - v) * t);
          // Dot matrix
          const mx = (fx - size * inset) / cell;
          const my = (fy - size * inset) / cell;
          const c = Math.floor(mx);
          const r = Math.floor(my);
          if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
            const dist = Math.hypot((mx - c - 0.5) * cell, (my - r - 0.5) * cell);
            if (dist <= r0) {
              const lit = dotAt(c, r);
              col = lit ?? col.map((v) => v + (255 - v) * 0.07);
            }
          }
          R += col[0]; G += col[1]; B += col[2]; A += 255;
        }
      }
      const n = S * S;
      const i = (y * size + x) * 4;
      const a = A / n;
      px[i] = a ? (R / (A / 255)) : 0;
      px[i + 1] = a ? (G / (A / 255)) : 0;
      px[i + 2] = a ? (B / (A / 255)) : 0;
      px[i + 3] = a;
    }
  }
  return png(size, size, px);
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function svg() {
  const cell = 10;
  const dots = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const lit = dotAt(c, r);
      const fill = lit ? `#${lit.map((v) => v.toString(16).padStart(2, "0")).join("")}` : "#ffffff";
      const op = lit ? "" : ' fill-opacity=".08"';
      dots.push(`<circle cx="${c * cell + 5}" cy="${r * cell + 5}" r="4.2" fill="${fill}"${op}/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 162 162"><rect x="-6" y="-6" width="162" height="162" rx="34" fill="#1b1740"/>${dots.join("")}</svg>\n`;
}

const files = {
  "icon-192.png": draw(192, { inset: 0.1, radius: 0.22 }),
  "icon-512.png": draw(512, { inset: 0.1, radius: 0.22 }),
  // Maskable: full bleed, everything important inside the middle 80%.
  "icon-maskable-512.png": draw(512, { inset: 0.16 }),
  // iOS rounds the corners itself and shows black behind transparency, so fill the square.
  "apple-touch-icon.png": draw(180, { inset: 0.1 }),
  "favicon-32.png": draw(32, { inset: 0.02, radius: 0.2 }),
  "favicon.svg": svg(),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(resolve(out, name), data);
  console.log("wrote", name, data.length, "bytes");
}
