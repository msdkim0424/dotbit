import { beadReady, paintBeads, type Spot } from "../../src/beads/paint";
import { AWAKE, cheek, curve, eye, nose, type Pose } from "../../src/beads/pose";
import { LAYER, noraBeads, WOOL } from "../../src/beads/nora";
const B = "#5aa2ff", C = "#ff7a6b", M = "#2ad69b", Y = "#ffc233", P = "#f9a8b4";
type Icon = { label: string; ground: string; pose: Pose; wide: number; at: [number, number]; wool: Record<number, string>; ring?: [number, number, number, number]; feat?: number };
const shut: Partial<Pose> = { lid: 1, tilt: 0.05, ears: -0.35, ear2: -0.35 };
/** A portrait: the wool close round the head, no feet, and a larger face. */
function portrait(px: number, i: Icon): Spot[] {
  const step = px / i.wide, w = step * 26;
  const x0 = px / 2 - i.at[0] * step, y0 = px / 2 - i.at[1] * step;
  const all = noraBeads(x0, y0, w, i.pose, []);
  const [n, rx, ry, r] = i.ring ?? [11, 7.9, 7, 2.95];
  const wool: Spot[] = Array.from({ length: n }, (_, k) => {
    const a = -Math.PI / 2 + ((k + 0.5) / n) * Math.PI * 2, wob = Math.sin(k * 2.4 + 0.6);
    const color = i.wool[k];
    return { x: x0 + (13 + Math.cos(a) * (rx + wob * 0.2)) * step, y: y0 + (12 + Math.sin(a) * (ry + wob * 0.2)) * step, r: (r + wob * 0.18) * step, layer: LAYER.wool, ...(color ? { color } : { color: WOOL, as: "wool" as const }) };
  });
  const head = all.filter((s) => s.layer === LAYER.head && !s.draw);
  const fringe = all.filter((s) => s.layer === LAYER.fringe);
  const f = i.feat ?? 1.22, tilt = i.pose.tilt, cos = Math.cos(tilt), sin = Math.sin(tilt);
  const put = (c: number, rr: number, radius: number, draw: Spot["draw"]): Spot => ({
    x: x0 + (13 + c * cos - (rr - 4) * sin) * step, y: y0 + (12.9 + 4 + c * sin + (rr - 4) * cos) * step, r: radius * step, layer: LAYER.head, turn: tilt, color: "#1b1c21", draw,
  });
  const face: Spot[] = [];
  for (const s of [-1, 1]) face.push(put(s * 4.5, 2.9, 1.3 * f, cheek("#ff8f8f")));
  for (const s of [-1, 1]) {
    const closed = i.pose.lid >= 1 || (s > 0 && i.pose.wink >= 1);
    face.push(closed ? put(s * 3.3, 0, 1.75 * f, curve(0.6, 1, 0.42)) : put(s * 3.2, -0.3, 1.8 * f * 1.04, eye(0, s, "#e3a36c")));
  }
  face.push(put(0, 1.7, 0.7 * f, nose), put(0, 2.75, 1.35 * f, curve(0.5, 1, 0.4)));
  return [...wool, ...head, ...face, ...fringe];
}
const base = { ground: Y, wide: 20.6, at: [13, 11.6] as [number, number], wool: { 0: B, 2: C, 4: P, 6: M, 8: B, 10: C } as Record<number, string> };
const few = { 0: B, 3: M, 7: C, 9: P } as Record<number, string>;
export const ICONS: Icon[] = [
  { ...base, label: "A asleep", pose: { ...AWAKE, ...shut }, wool: few },
  { ...base, label: "B asleep bigger", pose: { ...AWAKE, ...shut }, wool: few, wide: 18.4, at: [13, 12.1] },
  { ...base, label: "C awake", pose: { ...AWAKE }, wool: few },
  { ...base, label: "D wink", pose: { ...AWAKE, wink: 1, tilt: 0.05 }, wool: few },
  { ...base, label: "E asleep, plain wool", pose: { ...AWAKE, ...shut }, wool: { 0: B } },
  { ...base, label: "F asleep, sky", ground: "#5aa2ff", pose: { ...AWAKE, ...shut }, wool: { 0: Y, 3: M, 7: C, 9: P } },
  { ...base, label: "G asleep, green", ground: "#0b6b4a", pose: { ...AWAKE, ...shut }, wool: { 0: B, 3: Y, 7: C, 9: P } },
  { ...base, label: "H asleep, night", ground: "#1b1c21", pose: { ...AWAKE, ...shut }, wool: few },
];
function canvas(i: Icon, px: number) {
  const c = document.createElement("canvas"); c.width = c.height = px;
  const ctx = c.getContext("2d")!; ctx.fillStyle = i.ground; ctx.fillRect(0, 0, px, px);
  paintBeads(ctx, portrait(px, i), 1);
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
  row("In a row", "", (r) => { others.slice(0, 1).forEach((o) => r.append(fig(img(o.src), o.name))); ICONS.forEach((i) => r.append(fig(canvas(i, 192), i.label))); others.slice(1, 2).forEach((o) => r.append(fig(img(o.src), o.name))); });
  row("Small", "s", (r) => { others.slice(0, 5).forEach((o) => r.append(fig(img(o.src), o.name))); ICONS.forEach((i) => r.append(fig(canvas(i, 88), i.label))); });
  await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
  document.body.dataset.ready = "1";
});
