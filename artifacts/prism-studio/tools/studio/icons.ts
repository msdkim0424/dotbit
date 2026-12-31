import { beadReady, paintBeads } from "../../src/beads/paint";
import { ASLEEP, AWAKE, noraBeads, type Pose } from "../../src/beads/nora";
const B = "#5aa2ff", C = "#ff7a6b", M = "#2ad69b", Y = "#ffc233", P = "#f9a8b4";
type Icon = { label: string; ground: string; pose: Pose; size: number; dx: number; dy: number; wool: string[] };
const zoom = { size: 1.24, dx: 0, dy: 0.01, wool: [B, C, M, P, B] };
export const ICONS: Icon[] = [
  { label: "1 Awake", ground: "#ffc233", pose: { ...AWAKE }, ...zoom },
  { label: "2 One eye open", ground: "#ffc233", pose: { ...AWAKE, wink: 1, tilt: 0.05 }, ...zoom },
  { label: "3 Sleepy", ground: "#ffc233", pose: { ...AWAKE, lid: 0.36, ears: -0.3, ear2: -0.3 }, ...zoom },
  { label: "4 Asleep", ground: "#ffc233", pose: { ...AWAKE, lid: 1, tilt: 0.05, ears: -0.6, ear2: -0.6 }, ...zoom },
  { label: "5 Asleep, bubble", ground: "#ffc233", pose: { ...AWAKE, lid: 1, tilt: 0.05, ears: -0.6, ear2: -0.6, bubble: 3.9 }, ...zoom },
  { label: "6 Asleep, at night", ground: "#1b1c21", pose: { ...AWAKE, lid: 1, tilt: 0.05, ears: -0.6, ear2: -0.6, bubble: 3.9 }, ...zoom, wool: [B, C, M, P, Y] },
  { label: "7 One eye open, bubble", ground: "#ffc233", pose: { ...AWAKE, wink: 1, tilt: 0.05, bubble: 3.2 }, ...zoom },
  { label: "8 Asleep, sky", ground: "#5aa2ff", pose: { ...AWAKE, lid: 1, tilt: 0.05, ears: -0.6, ear2: -0.6, bubble: 3.9 }, ...zoom, wool: [Y, C, M, P, Y] },
];
function canvas(i: Icon, px: number) {
  const c = document.createElement("canvas"); c.width = c.height = px;
  const ctx = c.getContext("2d")!; ctx.fillStyle = i.ground; ctx.fillRect(0, 0, px, px);
  const w = px * i.size;
  paintBeads(ctx, noraBeads((px - w) / 2 + i.dx * px, (px - w * (22 / 26)) / 2 + i.dy * px, w, i.pose, i.wool), 1);
  return c;
}
const fig = (node: HTMLElement, label: string) => { const f = document.createElement("figure"), t = document.createElement("figcaption"); t.textContent = label; f.append(node, t); return f; };
const img = (src: string) => { const n = new Image(); n.src = src; return n; };
void beadReady().then(async () => {
  const list: { name: string }[] = await (await fetch("./.scratch/list.json")).json();
  const root = document.getElementById("b")!;
  const others = list.map((l, i) => ({ src: `./.scratch/${String(i).padStart(2, "0")}.jpg`, name: l.name })).filter((_, i) => ![4, 13].includes(i));
  const row = (title: string, cls: string, make: (r: HTMLElement) => void) => { const h = document.createElement("h2"); h.textContent = title; const r = document.createElement("div"); r.className = `row ${cls}`; make(r); root.append(h, r); };
  row("Choices", "b", (r) => ICONS.forEach((i) => r.append(fig(canvas(i, 520), i.label))));
  row("In a row", "", (r) => { others.slice(0, 2).forEach((o) => r.append(fig(img(o.src), o.name))); ICONS.slice(0, 4).forEach((i) => r.append(fig(canvas(i, 192), i.label))); others.slice(2, 6).forEach((o) => r.append(fig(img(o.src), o.name))); });
  row("In a row", "", (r) => { others.slice(0, 2).forEach((o) => r.append(fig(img(o.src), o.name))); ICONS.slice(4).forEach((i) => r.append(fig(canvas(i, 192), i.label))); others.slice(2, 6).forEach((o) => r.append(fig(img(o.src), o.name))); });
  row("Small", "s", (r) => { others.slice(0, 5).forEach((o) => r.append(fig(img(o.src), o.name))); ICONS.forEach((i) => r.append(fig(canvas(i, 88), i.label))); });
  await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
  document.body.dataset.ready = "1";
});
