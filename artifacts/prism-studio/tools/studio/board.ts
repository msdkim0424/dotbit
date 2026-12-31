import { beadReady, paintBeads } from "../../src/beads/paint";
import { castBeads, type Friend, type Who } from "../../src/beads/cast";
import { ASLEEP, AWAKE, type Pose } from "../../src/beads/pose";
const board = document.getElementById("board")!;
const B = "#5aa2ff", C = "#ff7a6b", M = "#2ad69b", Y = "#ffc233", P = "#f9a8b4";
function draw(label: string, w: number, h: number, ground: string, who: Who, pose: Partial<Pose>, wool: string[] = [], friends: Friend[] = [], size = 0.84, s = 2) {
  const f = document.createElement("figure"), c = document.createElement("canvas"), cap = document.createElement("figcaption");
  c.width = w * s; c.height = h * s; c.style.width = `${w}px`; c.style.height = `${h}px`; c.style.background = ground;
  cap.textContent = label; f.append(c, cap); board.append(f);
  const inner = w * size;
  paintBeads(c.getContext("2d")!, castBeads(who, (w - inner) / 2, h - inner * (22 / 26) - h * 0.06, inner, { ...AWAKE, ...pose }, wool, friends), s);
}
void beadReady().then(() => {
  const sky = "#bfe1fb", sun = "#ffc233", pink = "#f9a8b4", night = "#1b1c21";
  const five = [B, C, Y, M, P];
  const all: Friend["species"][] = ["bibo", "lumi", "mochi", "pip"];
  const sleep = (n: number): Friend[] => all.slice(0, n).map((species) => ({ species, pose: { ...ASLEEP, bubble: 0 } }));
  const up = (n: number): Friend[] => all.slice(0, n).map((species) => ({ species, pose: AWAKE }));
  for (const w of all) draw(w, 230, 215, w === "bibo" ? sun : w === "mochi" ? sky : pink, w, {});
  for (const w of all) draw(`${w} sleepy`, 230, 215, w === "bibo" ? sun : w === "mochi" ? sky : pink, w, { lid: 0.42, ears: -0.5, ear2: -0.5 });
  for (const w of all) draw(`${w} yawn`, 230, 215, w === "bibo" ? sun : w === "mochi" ? sky : pink, w, { yawn: 1, ears: -0.7, ear2: -0.7 });
  for (const w of all) draw(`${w} asleep`, 230, 215, night, w, { ...ASLEEP, bubble: 0 });
  for (const n of [1, 2, 3, 4]) draw(`${n} asleep on her`, 300, 330, night, "nora", ASLEEP, five, sleep(n), 0.82);
  for (const n of [1, 4]) draw(`${n} awake`, 300, 330, sun, "nora", {}, five, up(n), 0.82);
  draw("one awake, Nora asleep", 300, 330, sun, "nora", { ...ASLEEP, bubble: 4.6, headX: -1 }, five, up(1), 0.82);
  draw("in the air", 300, 330, sky, "nora", { squash: -0.1, hop: 2, ears: 1, ear2: 1, lean: 0.08, joy: true }, five, up(4), 0.82);
  document.body.dataset.ready = "1";
});
