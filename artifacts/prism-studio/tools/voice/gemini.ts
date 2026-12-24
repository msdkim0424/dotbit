// Gemini text-to-speech, and Gemini listening back to check each clip. Build time only.
// Needs GOOGLE_API_KEY (a Gemini API key for generativelanguage.googleapis.com).

import type { ClipChecker, ClipSource, Pcm, SoundHint } from "./source.ts";
import type { Speed } from "../../src/session/voicePieces.ts";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
const TTS_MODEL = "gemini-3.1-flash-tts-preview";
const CHECK_MODEL = "gemini-3.8-flash";
/** Chosen by ear-test against Sulafat, Achernar, Autonoe, Puck and Vindemiatrix: see tools/voice/README.md. */
const VOICE = "Leda";

// The newer 3.8 TTS models read bracketed directions aloud; 3.1 takes them as a lead-in reliably.
const STYLE: Record<Speed, string> = {
  normal: "Say warmly and cheerfully, like a kind buddy talking to a five-year-old, clear and unhurried",
  slow: "Say this very slowly and clearly, gently stretching each sound, for a child learning to hear the sounds in a word",
};

function key(): string {
  const k = process.env.GOOGLE_API_KEY;
  if (!k) throw new Error("Set GOOGLE_API_KEY to a Gemini API key.");
  return k;
}

async function call(model: string, body: unknown): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    }).catch((e: unknown) => ({ ok: false, status: 0, text: async () => String(e) }) as Response);
    if (res.ok) return res.json();
    const retry = res.status === 0 || res.status === 429 || res.status >= 500;
    if (!retry || attempt >= 5) throw new Error(`${model} ${res.status}: ${(await res.text()).slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt + Math.random() * 1000));
  }
}

async function tts(prompt: string): Promise<Pcm> {
  const d = await call(TTS_MODEL, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
    },
  });
  const part = d?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
  if (!part) throw new Error(`no audio: ${JSON.stringify(d).slice(0, 300)}`);
  const { mimeType, data } = part.inlineData as { mimeType: string; data: string };
  let bytes = Buffer.from(data, "base64");
  // Usually raw L16; some models wrap it in a WAV header.
  if (/wav/i.test(mimeType) && bytes.subarray(0, 4).toString() === "RIFF") bytes = bytes.subarray(44);
  const rate = Number(/rate=(\d+)/.exec(mimeType)?.[1] ?? 24000);
  return { sampleRate: rate, data: bytes };
}

export const gemini: ClipSource = {
  id: `gemini:${TTS_MODEL}:${VOICE}:v1`,
  speak: (text, speed) => tts(`${STYLE[speed]}: ${text}`),
  sound: (sound, hint, attempt) => {
    const how = hint.long
      ? `Hold it steadily for about one second, as one continuous sound`
      : `Make it as short and clipped as possible`;
    const extra = attempt > 0 ? " Absolutely no vowel after it, and do not say it twice." : "";
    return tts(
      `Say only this single speech sound, the way a phonics teacher models it (${hint.example}), ` +
        `with no letter name and no extra vowel after it. ${how}.${extra}: ${hint.spelled}`,
    );
  },
};

async function listen(mp3: Buffer, ask: string): Promise<string> {
  const d = await call(CHECK_MODEL, {
    contents: [{ parts: [{ inlineData: { mimeType: "audio/mpeg", data: mp3.toString("base64") } }, { text: ask }] }],
    generationConfig: { temperature: 0 },
  });
  return (d?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? "").join("").trim();
}

export const geminiChecker: ClipChecker = {
  transcribe: (mp3) =>
    listen(mp3, "Transcribe exactly what is spoken in this audio, word for word. Output only the words, nothing else."),
  async confirm(mp3, text) {
    const said = await listen(
      mp3,
      `A young child will hear this clip in a reading app. The clip is meant to say exactly: "${text}". ` +
        `Listen carefully. Is every word there, in order, clearly and correctly pronounced, with nothing extra ` +
        `(no instructions read aloud)? Answer YES or NO, then a few words why.`,
    );
    return /^\W*YES\b/i.test(said);
  },
  async judgeSound(mp3, sound, hint) {
    const said = await listen(
      mp3,
      `This clip should be ONE isolated English speech sound for phonics teaching: the sound "${sound}" (${hint.example}). ` +
        `Write in IPA exactly what you hear, including any vowel after a consonant, any letter name, or any second sound. ` +
        `Then give a verdict: PURE if it is only that one sound; NEAR if it is that sound with only a very short, faint ` +
        `neutral vowel after a voiced stop or glide (b, d, g, j, ch, w, y); NOT if it is anything else (a letter name, a word, two sounds, ` +
        `a long vowel after it, or the wrong sound). Format exactly: /ipa/ VERDICT`,
    );
    const verdict = /\bPURE\b/.test(said) ? "PURE" : /\bNEAR\b/.test(said) ? "NEAR" : "NOT";
    return { verdict, heard: said };
  },
};
