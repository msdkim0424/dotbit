// Which of the device's voices the buddy uses. No browser code, so it can be tested.

export interface DeviceVoice {
  name: string;
  lang: string;
  /** true: the words are spoken on the device. false: the browser sends them to a company's server to be spoken. */
  localService: boolean;
}

/** macOS and iOS novelty voices, and the robotic "Eloquence" set. Never for a child's buddy. */
const NOVELTY =
  /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley|Fred|Junior|Ralph|Kathy)\b/i;
/** Warm, clear voices that ship on common devices, best first. */
const LIKED = ["Ava", "Samantha", "Allison", "Susan", "Zoe", "Evan", "Nicky", "Joelle", "Aria", "Jenny", "Libby", "Sonia", "Karen", "Moira", "Tessa", "Serena", "Daniel"];

function score(v: DeviceVoice): number {
  if (NOVELTY.test(v.name)) return -100;
  let s = 0;
  if (v.lang === "en-US" || v.lang === "en_US") s += 30;
  else if (/^en[-_](GB|AU|CA|IE|NZ)/i.test(v.lang)) s += 20;
  else s += 5;
  if (/premium|enhanced|neural|natural/i.test(v.name)) s += 25;
  const liked = LIKED.findIndex((n) => v.name.includes(n));
  if (liked >= 0) s += 20 - liked * 0.5;
  return s;
}

/**
 * The best English voice that speaks on the device itself. Online voices (Chrome's "Google US English", Edge's
 * "Online (Natural)" ones) are never used, however good: some lines hold the child's name.
 */
export function pickVoice<V extends DeviceVoice>(voices: readonly V[]): V | undefined {
  return voices.filter((v) => v.localService && /^en([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0];
}
