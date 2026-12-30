// The speech model: sound in, words out, in a worker so the page never stutters.
//
// It is OpenAI's Whisper base, English only (MIT). A version with children's speech added to its training did no better
// on children explaining themselves, and its recordings aren't licensed for a product (docs/TALK.md).
// Its files come from this site. ear.ts saves them on the device, and they are read from there.
import { AutoProcessor, AutoTokenizer, env, WhisperForConditionalGeneration, type Processor, type PreTrainedTokenizer, type PreTrainedModel } from "@huggingface/transformers";

import { EAR_CACHE, EAR_HOME } from "./ear";

const MODEL = "whisper-base.en";
const RATE = 16_000;
/** The model is built for 30 seconds. Ten is enough for an answer, three times as quick, and no worse. */
const ROOM_S = 10;

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = EAR_HOME;
env.cacheKey = EAR_CACHE;
const wasm = env.backends.onnx.wasm!;
wasm.wasmPaths = { mjs: `${EAR_HOME}ort-wasm-simd-threaded.mjs`, wasm: `${EAR_HOME}ort-wasm-simd-threaded.wasm` };
wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

let parts: [Processor, PreTrainedTokenizer, PreTrainedModel] | null = null;

/**
 * The sound at the rate the model takes. Whatever is too high for that rate is filtered out on the way (a windowed sinc):
 * just skipping samples would fold it back down as noise, and children's voices have plenty up there.
 */
function atModelRate(sound: Float32Array, rate: number): Float32Array {
  const step = rate / RATE;
  if (step === 1) return sound;
  const wide = Math.max(1, step);
  const reach = Math.ceil(wide * 16);
  // The filter, worked out 64 times for every sample it covers.
  const filter = Float32Array.from({ length: reach * 64 + 1 }, (_, i) => {
    const x = i / 64;
    const wave = (Math.PI * x) / wide;
    return ((x ? Math.sin(wave) / wave : 1) * (0.5 + 0.5 * Math.cos((Math.PI * x) / reach))) / wide;
  });
  return Float32Array.from({ length: Math.floor(sound.length / step) }, (_, i) => {
    const middle = i * step;
    let sum = 0;
    for (let j = Math.max(0, Math.ceil(middle - reach)); j <= Math.min(sound.length - 1, middle + reach); j++) {
      sum += sound[j] * filter[Math.round(Math.abs(j - middle) * 64)];
    }
    return sum;
  });
}

async function read(sound: Float32Array): Promise<string> {
  const [processor, tokenizer, model] = parts!;
  const seconds = sound.length / RATE;
  const input = await processor.feature_extractor!(sound, { max_length: (seconds < ROOM_S ? ROOM_S : 30) * RATE });
  // Children say at most four or five words a second. The limit stops the model running on when it hears only noise.
  const out = await model.generate({ ...input, max_new_tokens: Math.ceil(seconds * 9) + 6 });
  return tokenizer.batch_decode(out as never, { skip_special_tokens: true })[0].trim();
}

self.onmessage = async ({ data }: MessageEvent<{ id: number; sound: Float32Array; rate: number }>) => {
  let said = "";
  try {
    said = await read(atModelRate(data.sound, data.rate));
  } catch (error) {
    console.warn("The ear could not read that:", error);
  }
  self.postMessage({ id: data.id, said });
};

Promise.all([
  AutoProcessor.from_pretrained(MODEL),
  AutoTokenizer.from_pretrained(MODEL),
  WhisperForConditionalGeneration.from_pretrained(MODEL, { dtype: "q8", device: "wasm" }),
]).then(
  async (loaded) => {
    parts = loaded;
    // The first run is the slow one. Get it over with now, on silence.
    await read(new Float32Array(RATE));
    self.postMessage({ ready: true });
  },
  (error) => {
    console.warn("The ear could not start:", error);
    self.postMessage({ ready: false });
  }
);
