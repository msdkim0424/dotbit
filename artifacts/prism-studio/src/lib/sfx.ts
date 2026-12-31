// Lightweight 8-bit Web Audio chiptune sound effects (zero external assets)
let audioCtx: AudioContext | null = null;
let quiet = false;

/** Sound off means every beep too, not only the voice. */
export function setSfxMuted(value: boolean) {
  quiet = value;
}

/**
 * Call from inside a tap. iOS and Safari keep audio locked until a gesture starts it,
 * and an AudioContext made outside one stays suspended.
 */
export function unlockSfx() {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    // A silent one-sample buffer is the documented way to unlock Web Audio on iOS.
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // Nothing to unlock.
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function beep(freq: number, duration: number, type: OscillatorType = "square", gainPeak = 0.06, delay = 0) {
  if (quiet) return;
  const ctx = getCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** A bubble bursting: two quick blips on their way up. */
export function playPop() {
  if (quiet) return;
  const ctx = getCtx();
  if (!ctx) return;
  [[0, 320, 980, 0.16], [0.045, 700, 1700, 0.07]].forEach(([delay, from, to, loud]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    osc.type = "sine";
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + 0.05);
    gain.gain.setValueAtTime(loud, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  });
}

/** Five notes down to the first one of the scale, as Nora falls asleep. */
export function playGoodNight() {
  [392, 329.63, 349.23, 293.66, 261.63].forEach((note, i) => {
    beep(note, i === 4 ? 1.6 : 0.7, "sine", 0.09, i * 0.42);
    beep(note * 2, i === 4 ? 1.1 : 0.45, "sine", 0.02, i * 0.42);
  });
}

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export function playTapSound(index: number) {
  const freq = PENTATONIC[index % PENTATONIC.length];
  beep(freq, 0.09, "square", 0.05);
}

export function playSuccessFanfare() {
  beep(523.25, 0.1, "square", 0.06, 0);
  beep(659.25, 0.1, "square", 0.06, 0.09);
  beep(783.99, 0.12, "square", 0.06, 0.18);
  beep(1046.5, 0.22, "square", 0.07, 0.28);
}

export function playGentleBoop() {
  beep(240, 0.12, "triangle", 0.07, 0);
  beep(196, 0.14, "triangle", 0.06, 0.11);
}

export function playHatchChime() {
  beep(392.0, 0.08, "square", 0.05, 0);
  beep(523.25, 0.08, "square", 0.05, 0.08);
  beep(659.25, 0.14, "square", 0.06, 0.16);
}
