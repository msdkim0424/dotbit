// The speech model: sound in, words out, in a worker so the page never stutters.
//
// It is OpenAI's Whisper base, English only (MIT). A version with children's speech added to its training did no better
// on children explaining themselves, and its recordings aren't licensed for a product (docs/TALK.md).
// Its files come from this site, and are kept by the browser after the first time.
import { AutoProcessor, AutoTokenizer, env, WhisperForConditionalGeneration, type Processor, type PreTrainedTokenizer, type PreTrainedModel } from "@huggingface/transformers";

const HOME = `${import.meta.env.BASE_URL}ear/`;
const MODEL = "whisper-base.en";
const RATE = 16_000;
/** The model is built for 30 seconds. Ten is enough for an answer, three times as quick, and no worse. */
const ROOM_S = 10;

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = HOME;
const wasm = env.backends.onnx.wasm!;
wasm.wasmPaths = `${HOME}ort/`;
wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

let parts: [Processor, PreTrainedTokenizer, PreTrainedModel] | null = null;

async function read(sound: Float32Array): Promise<string> {
  const [processor, tokenizer, model] = parts!;
  const seconds = sound.length / RATE;
  const input = await processor.feature_extractor!(sound, { max_length: (seconds < ROOM_S ? ROOM_S : 30) * RATE });
  // Children say at most four or five words a second. The limit stops the model running on when it hears only noise.
  const out = await model.generate({ ...input, max_new_tokens: Math.ceil(seconds * 9) + 6 });
  return tokenizer.batch_decode(out as never, { skip_special_tokens: true })[0].trim();
}

self.onmessage = async ({ data }: MessageEvent<{ id: number; sound: Float32Array }>) => {
  let said = "";
  try {
    said = await read(data.sound);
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
