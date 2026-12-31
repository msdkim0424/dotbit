// Strips of film: each row is one piece of acting, a frame every so many seconds.
import { Actor, type Cue } from "../../src/beads/acting";
import { castBeads, PACE, type Who } from "../../src/beads/cast";
import { beadReady, paintBeads } from "../../src/beads/paint";
const five = ["#5aa2ff", "#ff7a6b", "#ffc233", "#2ad69b", "#f9a8b4"];
const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
function strip(title: string, who: Who, first: Cue["mood"], every: number, cues: (t: number) => Cue, from = 0, ground = "#bfe1fb", frames = 14) {
  const W = 128, H = 150, s = 2;
  const c = document.createElement("canvas"), h = document.createElement("h2");
  h.textContent = title; c.width = W * frames * s; c.height = H * s; c.style.width = `${W * frames}px`;
  const ctx = c.getContext("2d")!;
  const actor = new Actor(first, PACE[who], seeded(7));
  let t = 0;
  for (; t < from; t += 1 / 60) actor.step(1 / 60, cues(t));
  for (let i = 0; i < frames; i++) {
    const until = from + i * every;
    let pose = actor.step(0, cues(t));
    for (; t < until; t += 1 / 60) pose = actor.step(1 / 60, cues(t));
    const one = document.createElement("canvas"); one.width = W * s; one.height = H * s;
    const o = one.getContext("2d")!; o.fillStyle = i % 2 ? ground : ground; o.fillRect(0, 0, W * s, H * s);
    const w = W * 0.8, x = (W - w) / 2, y = H - w * (22 / 26) - 10, step = w / 26;
    const drops = actor.drops.map((d) => ({ x: x + d.x * step, y: y + d.y * step, r: d.r * step, color: "#cfe9ff", as: "ball" as const, layer: 9 }));
    paintBeads(o, [...castBeads(who, x, y, w, pose, five), ...drops], s);
    o.fillStyle = "rgb(27 28 33 / 0.5)"; o.font = `${10 * s}px system-ui`; o.fillText((t - from).toFixed(2), 6 * s, 14 * s);
    ctx.drawImage(one, i * W * s, 0);
  }
  document.getElementById("b")!.append(h, c);
}
void beadReady().then(() => {
  const night = "#1b1c21", sun = "#ffc233", pink = "#f9a8b4";
  strip("falls asleep", "nora", "idle", 0.42, (t) => ({ mood: t > 1 ? "asleep" : "idle", tired: 0.7 }), 1, night);
  strip("is woken", "nora", "asleep", 0.07, (t) => ({ mood: t > 2 ? "idle" : "asleep", snore: 4.6 }), 1.95, sun);
  strip("talks", "nora", "idle", 0.09, () => ({ mood: "speaking" }), 1);
  strip("jumps for joy", "nora", "idle", 0.055, () => ({ mood: "celebrating" }), 0.05, pink);
  strip("listens", "nora", "idle", 0.12, (t) => ({ mood: t > 1 ? "listening" : "idle" }), 1);
  strip("looks about", "nora", "idle", 0.5, () => ({ mood: "idle" }), 0, sun);
  strip("nods off", "nora", "idle", 0.42, () => ({ mood: "idle", tired: 1, watch: { x: 0, y: 0 } }), 0.6, sun);
  strip("Jeff looks about", "pip", "idle", 0.35, () => ({ mood: "idle" }), 0, pink);
  strip("Viv falls asleep", "lumi", "idle", 0.42, (t) => ({ mood: t > 1 ? "asleep" : "idle", snore: 0 }), 1, night);
  document.body.dataset.ready = "1";
});
