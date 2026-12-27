import assert from "node:assert/strict";
import { test } from "node:test";
import { pickVoice } from "./pickVoice.ts";

const v = (name: string, localService: boolean, lang = "en-US") => ({ name, lang, localService });

test("the child's name never goes to an online voice: the device's own voice wins, however plain", () => {
  // Chrome on Windows, then Edge.
  const chrome = [v("Google US English", false), v("Google UK English Female", false, "en-GB"), v("Microsoft Zira - English (United States)", true)];
  assert.equal(pickVoice(chrome)?.name, "Microsoft Zira - English (United States)");
  const edge = [v("Microsoft Aria Online (Natural) - English (United States)", false), v("Microsoft David - English (United States)", true)];
  assert.equal(pickVoice(edge)?.name, "Microsoft David - English (United States)");
});

test("with only online voices there is no voice, and the words on screen have to do", () => {
  assert.equal(pickVoice([v("Google US English", false)]), undefined);
  assert.equal(pickVoice([]), undefined);
});

test("on Apple devices: a clear voice, never a novelty one or another language", () => {
  const mac = [v("Albert", true), v("Bad News", true), v("Karen", true, "en-AU"), v("Samantha", true), v("Yuna", true, "ko-KR")];
  assert.equal(pickVoice(mac)?.name, "Samantha");
  assert.equal(pickVoice([v("Yuna", true, "ko-KR")]), undefined);
});
