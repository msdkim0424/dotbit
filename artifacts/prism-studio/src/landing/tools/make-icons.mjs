// Draws the FiveStudy Kids app icons into public/: FiveStudy's white "5" on a bright teal-to-blue tile, with a
// sun-yellow dot so it reads as the kids' app next to FiveStudy's own dark icon. No dependencies.
// Run: node artifacts/prism-studio/src/landing/tools/make-icons.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../../../public");

// The "5", traced from FiveStudy's mark (~/dev/FiveStudy/artifacts/fivestudy/public/logo-fivestudy-transparent.png,
// 1254px). Two pieces: the top bar, stem and middle bar; then the tick that forms the bowl and the bottom bar.
const FIVE = [
  [[405, 287], [735, 287], [810, 412], [524, 412], [524, 545], [813, 545], [696, 664], [405, 664]],
  [[405, 698], [524, 762], [524, 795], [632, 795], [840, 578], [908, 692], [684, 923], [405, 923]],
];
const BOX = { x: 405, y: 287, w: 503, h: 636 };

const TEAL = [0x1f, 0xc8, 0xbe]; // top right
const BLUE = [0x12, 0x57, 0xd6]; // bottom left
const SUN = [0xff, 0xc5, 0x33];
const WHITE = [0xff, 0xff, 0xff];

/** The 5 placed in a unit square: height `h` (fraction of the side), centred a little left of middle. */
function placeFive(h) {
  const s = h / BOX.h;
  const ox = 0.47 - (BOX.w * s) / 2;
  const oy = 0.5 - h / 2;
  return FIVE.map((poly) => poly.map(([x, y]) => [ox + (x - BOX.x) * s, oy + (y - BOX.y) * s]));
}

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * size: pixels. inset: fraction of the side kept clear around the 5 and the dot (maskable safe zone).
 * radius: corner radius as a fraction of the side (0 = full bleed square).
 */
function draw(size, { inset = 0.2, radius = 0 } = {}) {
  const px = new Uint8Array(size * size * 4);
  const S = 4; // supersampling per axis
  const rr = radius * size;
  const five = placeFive(1 - inset * 2);
  const dot = { x: 1 - inset - 0.02, y: inset + 0.06, r: 0.075 * (1 - inset * 2) / 0.6 };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const fx = x + (sx + 0.5) / S;
          const fy = y + (sy + 0.5) / S;
          if (rr > 0) {
            const cx = Math.min(Math.max(fx, rr), size - rr);
            const cy = Math.min(Math.max(fy, rr), size - rr);
            if ((fx - cx) ** 2 + (fy - cy) ** 2 > rr * rr) continue;
          }
          const u = fx / size;
          const v = fy / size;
          // Diagonal gradient: teal at the top right, blue at the bottom left.
          const t = Math.min(1, Math.max(0, (v + (1 - u)) / 2));
          let col = TEAL.map((c, i) => c + (BLUE[i] - c) * t);
          if (five.some((p) => inside(p, u, v))) col = WHITE;
          else if ((u - dot.x) ** 2 + (v - dot.y) ** 2 <= dot.r ** 2) col = SUN;
          R += col[0]; G += col[1]; B += col[2]; A += 255;
        }
      }
      const n = S * S;
      const i = (y * size + x) * 4;
      const a = A / n;
      px[i] = a ? R / (A / 255) : 0;
      px[i + 1] = a ? G / (A / 255) : 0;
      px[i + 2] = a ? B / (A / 255) : 0;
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

const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** The same tile as a vector, for favicon.svg and the in-app mark (components/Wordmark.tsx copies its paths). */
function svg(inset = 0.16) {
  const N = 100;
  const five = placeFive(1 - inset * 2)
    .map((p) => `M${p.map(([x, y]) => `${(x * N).toFixed(1)} ${(y * N).toFixed(1)}`).join("L")}Z`)
    .join("");
  const r = (0.075 * (1 - inset * 2)) / 0.6;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}">` +
    `<defs><linearGradient id="g" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hex(TEAL)}"/>` +
    `<stop offset="1" stop-color="${hex(BLUE)}"/></linearGradient></defs>` +
    `<rect width="${N}" height="${N}" rx="22" fill="url(#g)"/>` +
    `<path d="${five}" fill="#fff"/>` +
    `<circle cx="${((1 - inset - 0.02) * N).toFixed(1)}" cy="${((inset + 0.06) * N).toFixed(1)}" r="${(r * N).toFixed(1)}" fill="${hex(SUN)}"/>` +
    `</svg>\n`
  );
}

const files = {
  "icon-192.png": draw(192, { inset: 0.18, radius: 0.22 }),
  "icon-512.png": draw(512, { inset: 0.18, radius: 0.22 }),
  // Maskable: full bleed, everything important inside the middle 80%.
  "icon-maskable-512.png": draw(512, { inset: 0.24 }),
  // iOS rounds the corners itself and shows black behind transparency, so fill the square.
  "apple-touch-icon.png": draw(180, { inset: 0.18 }),
  "favicon-32.png": draw(32, { inset: 0.12, radius: 0.2 }),
  "favicon.svg": svg(0.14),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(resolve(out, name), data);
  console.log("wrote", name, data.length, "bytes");
}
if (process.argv.includes("--print-svg")) console.log(svg(0.16));
