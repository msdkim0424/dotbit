// How to ask for each single speech sound, and what counts as right. Sound names are the ones in content.ts.

import type { SoundHint } from "./source.ts";

const h = (example: string, spelled: string, long: boolean): SoundHint => ({ example, spelled, long });

export const SOUND_HINTS: Record<string, SoundHint> = {
  // Short vowels
  a: h("the short a at the start of apple", "a", true),
  e: h("the short e at the start of egg", "eh", true),
  i: h("the short i at the start of insect", "ih", true),
  o: h("the short o at the start of octopus", "o", true),
  u: h("the short u at the start of up", "uh", true),
  uh: h("the quick lazy vowel at the end of zebra", "uh", false),
  // Long and team vowels
  ee: h("the ee in bee", "eee", true),
  ie: h("the ie in pie", "eye", true),
  oa: h("the oa in boat", "oh", true),
  oo: h("the oo in moon", "ooo", true),
  ow: h("the ow in cow", "ow", true),
  ai: h("the ai in rain", "ay", true),
  ar: h("the ar in car", "ar", true),
  or: h("the or in fork", "or", true),
  er: h("the er in her", "er", true),
  air: h("the air in chair", "air", true),
  // Grade 1-2 reading
  oi: h("the oi in coin", "oy", true),
  yoo: h("the u in cube, which says its name", "yoo", true),
  // Sounds you can hold
  s: h("the s at the start of sun", "sss", true),
  m: h("the m at the start of moon", "mmm", true),
  n: h("the n at the start of nest", "nnn", true),
  f: h("the f at the start of fish", "fff", true),
  v: h("the v at the start of van", "vvv", true),
  z: h("the z at the start of zebra", "zzz", true),
  l: h("the l at the start of leg, tongue up behind the teeth", "lll", true),
  r: h("the r at the start of rabbit", "rrr", true),
  sh: h("the sh at the start of ship", "shhh", true),
  th: h("the soft th at the start of thumb, tongue between the teeth, not s", "thhh", true),
  ng: h("the ng at the end of sing", "ng", true),
  // Quick sounds
  b: h("the b at the start of bat", "b", false),
  d: h("the d at the start of dog", "d", false),
  g: h("the g at the start of goat", "g", false),
  k: h("the c at the start of cat", "k", false),
  p: h("the p at the start of pig", "p", false),
  t: h("the t at the start of top", "t", false),
  ch: h("the ch at the start of chick", "ch", false),
  j: h("the j at the start of jam", "j", false),
  h: h("the h at the start of hat, a breathy puff", "h", false),
  w: h("the w at the start of web", "w", false),
  y: h("the y at the start of yarn", "y", false),
};

/** Voiced stops and glides can't be said with no vowel at all; a faint one is how teachers say them too. */
export const NEAR_IS_FINE = new Set(["b", "d", "g", "j", "ch", "w", "y", "uh"]);
