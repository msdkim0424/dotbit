// Whether a grown-up said the buddy may listen, and the speech model it needs, kept on this device.
//
// Both belong to the device, not to the account: a yes on the iPad says nothing about the phone. The model is
// downloaded once, when a grown-up turns talking on (parent/Talk.tsx), and never again behind anyone's back: if the
// browser has thrown it away, talking waits until they download it again.

const YES_KEY = "dotbit:talk";
/** The words on the consent screen. Raise it when what they agree to changes, and everybody is asked again. */
const YES_VERSION = 1;

/** ear.worker.ts loads the model from here, and public/sw.js knows not to clear it away. */
export const EAR_CACHE = "dotbit-ear-v1";
/** A new model goes in a new folder: files already saved never change. */
export const EAR_HOME = `${import.meta.env.BASE_URL}ear/1/`;
/** What there is to download, written by the build. Saved last, so having it means having everything. */
const LIST = `${EAR_HOME}files.json`;

interface EarFile {
  path: string;
  size: number;
}

/** What a grown-up is asked to download. */
export const EAR_MB = Math.round(__EAR__ / 1e6);

/** False in a build without the model, and in a browser that can't do it. */
export const canListen = () =>
  EAR_MB > 0 && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode === "function" && typeof caches !== "undefined";

export function saidYes(): boolean {
  try {
    return (JSON.parse(localStorage.getItem(YES_KEY) ?? "null") as { v?: number } | null)?.v === YES_VERSION;
  } catch {
    return false;
  }
}

export function sayYes() {
  localStorage.setItem(YES_KEY, JSON.stringify({ v: YES_VERSION, at: new Date().toISOString() }));
}

/** Turns talking off on this device and gives the space back. */
export async function sayNo() {
  localStorage.removeItem(YES_KEY);
  await caches.delete(EAR_CACHE);
}

export async function earSaved(): Promise<boolean> {
  try {
    return !!(await (await caches.open(EAR_CACHE)).match(LIST));
  } catch {
    return false;
  }
}

/** Downloads what is missing. Files that arrived before a break are kept, so it goes on where it stopped. */
export async function saveEar(onProgress: (got: number, all: number) => void, stop: AbortSignal): Promise<void> {
  const list = await fetch(LIST, { cache: "no-store", signal: stop });
  if (!list.ok) throw new Error(`The list of files: ${list.status}`);
  const text = await list.text();
  const files = JSON.parse(text) as EarFile[];
  const cache = await caches.open(EAR_CACHE);
  const all = files.reduce((n, f) => n + f.size, 0);
  let got = 0;
  onProgress(got, all);
  // Without this, a browser short of space may drop it. It is only a request.
  void navigator.storage?.persist?.().catch(() => false);
  for (const { path, size } of files) {
    const url = EAR_HOME + path;
    if (!(await cache.match(url))) {
      const file = await fetch(url, { signal: stop });
      if (!file.ok || !file.body) throw new Error(`${path}: ${file.status}`);
      // Whole files go in the cache: older Safari can't store one that is still arriving.
      const parts: Uint8Array<ArrayBuffer>[] = [];
      let bytes = 0;
      for (const reader = file.body.getReader(); ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        bytes += value.length;
        onProgress(got + Math.min(bytes, size), all);
      }
      if (bytes !== size) throw new Error(`${path}: ${bytes} of ${size} bytes`);
      await cache.put(url, new Response(new Blob(parts), { headers: { "content-type": file.headers.get("content-type") ?? "application/octet-stream" } }));
    }
    got += size;
    onProgress(got, all);
  }
  await cache.put(LIST, new Response(text));
}
