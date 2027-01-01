// What they dream about: films that begin again where they end, so nobody notices when to stop watching.
import { castBeads } from "../../src/beads/cast";
import { disc } from "../../src/beads/paint";
import { AWAKE, COLS, ROWS } from "../../src/beads/pose";
import { WOOL_COLORS } from "../../src/beads/wool";
import { BREATH, breath, Depths, FLOOR, glass, WORLDS } from "../../src/landing/worlds";
import { FOUR_SOUND_WORDS, graphemesOf, READABLE_WORDS, THREE_SOUND_WORDS, TWO_SOUND_WORDS, wordNamed } from "../../src/session/content";
import { picture, PICTURES } from "./pictures";
import { between, clamp, ease, type Film, GREEN, H, INK, NIGHT, NIGHT_HILL, PINK, SKY, spring, type Stage, SUN, W, WHITE } from "./stage";

/** Her wool after nine nights. */
const WOOL = Array.from({ length: 9 }, (_, i) => WOOL_COLORS[(i * 2 + Math.floor(i / 5)) % 5]);

// ---------------------------------------------------------------------------
// What do sheep dream about? Of Hank, who dreams of Viv, who dreams of Deb, who dreams of Jeff, who dreams of a sheep.
// ---------------------------------------------------------------------------

/** How long one dream takes, and how much it hurries through the bubble: 1 would stop in between. */
const DREAM = 3;
const HURRY = 0.84;
const SAYS = [["What do sheep", "dream about?"], ["And Hank?"], ["And Viv?"], ["And Deb?"], ["And Jeff?"]];
/** How high each of them snores. */
const SINGS = [1, 0.74, 1.18, 1.06, 1.42];

const dreams: Film = {
  seconds: DREAM * WORLDS.length,
  cover: 0,
  loop: true,
  music: [{ kind: "lullaby", from: 0, to: DREAM * WORLDS.length, bars: 8 }],
  play(s) {
    const depths = new Depths();
    return () => {
      const frame = Math.round(s.t * 60);
      const step = Math.floor(frame / BREATH);
      const now = frame % BREATH;
      const pitch = SINGS[step % WORLDS.length];
      if (now === 6) s.sound("in", { pitch, loud: 0.9 });
      if (now === 104) s.sound("out", { pitch, loud: 0.8 });
      if (now === 92) s.sound("boop", { pitch: 1.5 + step * 0.12, loud: 0.42 });
      const p = now / BREATH;
      const deep = step + p - (HURRY / (Math.PI * 2)) * Math.sin(p * Math.PI * 2);
      depths.draw(s.ctx, W, H, deep, frame, (n) => ({ words: SAYS[n % WORLDS.length], wool: n % WORLDS.length ? [] : WOOL }));
      sign(s);
    };
  },
};

/** What it is, on every frame: a film without an end has nowhere to say it. */
function sign(s: Stage) {
  const { ctx } = s;
  const [wide, high, y] = [640, 128, 1420];
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.roundRect((W - wide) / 2, y, wide, high, high / 2);
  ctx.fill();
  ctx.drawImage(s.icon, (W - wide) / 2 + 24, y + 22, 84, 84);
  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = "800 47px Gabarito";
  ctx.letterSpacing = "-0.7px";
  ctx.fillText("FiveStudy Kids", (W - wide) / 2 + 130, y + 59);
  ctx.font = "600 33px Gabarito";
  ctx.letterSpacing = "0px";
  ctx.fillText("Ten minutes a night, ages 4 to 8", (W - wide) / 2 + 130, y + 100);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// What is Nora dreaming about? A word to sound out, for the child next to whoever is watching.
// ---------------------------------------------------------------------------

/** Every word of the app a dream can be made of here: it has a picture of our own, and each sound is recorded. */
const WORDS = new Map(
  [
    ...READABLE_WORDS, ...THREE_SOUND_WORDS, ...FOUR_SOUND_WORDS, ...TWO_SOUND_WORDS.filter((word) => word.graphemes),
    // The app only says these two, so it doesn't have which letters make which sound.
    { ...wordNamed("bee")!, graphemes: ["b", "ee"] },
    { ...wordNamed("sheep")!, graphemes: ["sh", "ee", "p"] },
  ].filter((word) => graphemesOf(word).length === word.sounds.length).map((word) => [word.text, word]),
);

/** A colour for the ground, the hill and the words, so a row of these films looks like a box of beads. */
const LOOKS: [ground: string, hill: string, ink: string][] = [[PINK, SUN, INK], [SKY, GREEN, INK], [GREEN, PINK, WHITE], [SUN, "#ff7a6b", INK], [NIGHT, NIGHT_HILL, WHITE]];
const DREAMT = [...Object.keys(PICTURES), "sheep"].filter((word) => WORDS.has(word));
const answer = (word: string) => (word === "sun" || word === "moon" ? `The ${word}!` : /^[aeiou]/.test(word) ? `An ${word}!` : `A ${word}!`);

const LONG = 12;
/** When the first sound comes and how long each one takes, when the child's turn is over, and when the bubble bursts. */
const FIRST = 1.75;
const EACH = 0.82;
const TURN = 2.7;
const BURST = LONG - 0.5;
/** Its middle when it is up, and how big. */
const UP = { x: W / 2 + 10, y: 760, r: 300 };

const dream = (word: string): Film => ({
  seconds: LONG,
  cover: 7.6,
  loop: true,
  music: [{ kind: "lullaby", from: 0, to: LONG, bars: 8 }],
  play(s) {
    const { ctx } = s;
    const { sounds } = WORDS.get(word)!;
    const chunks = graphemesOf(WORDS.get(word)!);
    const poses = breath("nora", 0);
    const last = FIRST + EACH * (chunks.length - 1);
    const turn = last + EACH + 0.15;
    const shown = turn + TURN;
    const size = chunks.join("").length > 4 ? 178 : 214;
    // A sheep that dreams of a sheep does it at night.
    const [ground, hill, color] = word === "sheep" ? LOOKS[4] : LOOKS[DREAMT.indexOf(word) % 4];

    return () => {
      const { t } = s;
      s.fill(ground);
      s.hill(hill, 1316);
      s.words(["What is Nora", "dreaming about?"], { size: 138, y: 262, color, from: -1, to: turn - 0.12, told: "What is Nora dreaming about?" });
      s.words(["Let your kid", "read it."], { size: 150, y: 268, color, from: turn, to: shown - 0.12, told: "Let your kid read it." });
      s.words([answer(word)], { size: 190, y: 352, color, from: shown, to: shown + 1.4 });
      s.words(["A new dream", "every night."], { size: 142, y: 264, color, from: shown + 1.54, to: LONG - 0.6, told: "A new dream every night." });
      // It leads to its first line again.
      if (t > LONG - 0.42) s.words(["What is Nora", "dreaming about?"], { size: 138, y: 262, color, from: LONG - 0.42, step: 0.03 });

      const frame = Math.round(t * 60);
      const pose = { ...poses[frame % 180] };
      // Something in it is nice.
      const smile = ease(t, shown, shown + 0.3) * (1 - ease(t, BURST, BURST + 0.2));
      pose.ears += smile * 0.5;
      pose.ear2 += smile * 0.5;
      const [px, py, wide] = [W / 2 - 330, FLOOR + 6 - (660 * ROWS) / COLS, 660];
      s.beads(castBeads("nora", px, py, wide, pose, WOOL));
      if (frame % 180 === 14) s.sound("in", { loud: 0.7 });
      if (frame % 180 === 108) s.sound("out", { loud: 0.7 });

      // From her nose, up over her, and out like a light.
      const up = t < BURST ? ease(t, 0, 0.95) : 1;
      const r = UP.r * (0.13 + 0.87 * up) * (1 + 0.014 * Math.sin((t / 3) * Math.PI * 2)) * (1 + 0.05 * Math.exp(-Math.max(0, t - shown) * 7) * Math.sin(Math.max(0, t - shown) * 24) * (t > shown ? 1 : 0));
      const x = between(W / 2 + 62, UP.x, up) + Math.sin((t / 6) * Math.PI * 2) * 7 * up;
      const y = between(FLOOR - 104, UP.y, up);
      if (s.now(BURST)) s.sound("pop", { loud: 1.1 });
      if (t >= BURST) {
        const p = (t - BURST) / 0.42;
        for (let i = 0; i < 12 && p < 1; i++) {
          const angle = (i / 12) * Math.PI * 2 + 0.2;
          const far = r * (0.92 + p * 0.42);
          disc(ctx, x + Math.cos(angle) * far, y + Math.sin(angle) * far + p * p * 90, 15 * (1 - p) * (i % 3 ? 1 : 1.5), "#dff0ff");
        }
        return sign(s);
      }
      disc(ctx, x, y, r, "#f3f9ff");
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(x, y);

      // The letters, each with a bead under it that lights up with its sound. Then all of them once more, quickly.
      const small = ease(t, shown - 0.05, shown + 0.3);
      ctx.save();
      ctx.translate(0, small * r * 0.66);
      ctx.scale(1 - small * 0.54, 1 - small * 0.54);
      ctx.font = `800 ${size}px Gabarito`;
      ctx.letterSpacing = "0px";
      ctx.textAlign = "left";
      const wides = chunks.map((c) => ctx.measureText(c).width);
      const gap = 14;
      let left = -(wides.reduce((a, b) => a + b, 0) + gap * (chunks.length - 1)) / 2;
      chunks.forEach((chunk, i) => {
        const at = FIRST + i * EACH;
        const again = turn + 0.35 + i * 0.3;
        if (s.now(at)) {
          s.sound("tap", { pitch: i, loud: 0.45 });
          s.say(`sound|${sounds[i]}`);
        }
        if (s.now(again)) s.sound("tap", { pitch: i, loud: 0.8 });
        const p = spring(t, at, 0.36);
        const hop = Math.sin(clamp((t - again) / 0.3) * Math.PI) * 26;
        if (t >= at) {
          const middle = left + wides[i] / 2;
          ctx.save();
          ctx.translate(middle, size * 0.2 - hop);
          ctx.scale(0.5 + 0.5 * p, 0.5 + 0.5 * p);
          ctx.fillStyle = INK;
          ctx.fillText(chunk, -wides[i] / 2, size * 0.1);
          ctx.restore();
          const lit = (t > at && t < at + EACH * 0.9) || (t > again && t < again + 0.32) || t >= shown;
          s.beads([{ x: middle, y: size * 0.62, r: 21 * p * (lit ? 1.18 : 1), color: lit ? SUN : "#cfe3f5" }]);
        }
        left += wides[i] + gap;
      });
      ctx.restore();

      // What it says.
      if (s.now(shown)) {
        s.say(word, { rate: 1 });
        [5, 7, 9].forEach((pitch) => s.sound("note", { pitch, loud: 0.5 }));
      }
      const here = spring(t, shown, 0.5);
      if (t >= shown) {
        const jump = Math.abs(Math.sin(clamp((t - shown - 0.5) / 1.1) * Math.PI * 2)) * 26;
        if (word === "sheep") s.beads(castBeads("nora", -r * 0.62 * here, (-r * 0.2 - r * 0.62 * (ROWS / COLS)) * here - jump, r * 1.24 * here, { ...AWAKE, joy: true }, WOOL));
        else s.beads(picture(PICTURES[word as keyof typeof PICTURES], 0, -r * 0.17 - jump, r * 1.16 * here));
      }
      ctx.restore();
      glass(ctx, x, y, r);
      sign(s);
    };
  },
});

export const DREAMS: Record<string, Film> = {
  dreams,
  ...Object.fromEntries(DREAMT.map((word) => [`dream-${word}`, dream(word)])),
};
