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
  /** The sizes of PATH.0, PATH.1 and so on, for a file too big for the host to send at once (tools/ear/plugin.ts). */
  pieces?: number[];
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

/** One download, to keep whole: older Safari can't store one that is still arriving. */
async function fetchWhole(url: string, size: number, onBytes: (got: number) => void, stop: AbortSignal): Promise<Response> {
  const answer = await fetch(url, { cache: "no-store", signal: stop });
  if (!answer.ok || !answer.body) throw new Error(`${url}: ${answer.status}`);
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  for (const reader = answer.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onBytes(Math.min(got, size));
  }
  if (got !== size) throw new Error(`${url}: ${got} of ${size} bytes`);
  return new Response(new Blob(parts), { headers: { "content-type": answer.headers.get("content-type") ?? "application/octet-stream" } });
}

/** Downloads what is missing. What arrived before a break is kept, so it goes on where it stopped. */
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
  for (const { path, size, pieces } of files) {
    const url = EAR_HOME + path;
    const before = got;
    if (!(await cache.match(url))) {
      const downloads = pieces?.map((n, i) => ({ url: `${url}.${i}`, size: n })) ?? [{ url, size }];
      for (const d of downloads) {
        if (!(await cache.match(d.url))) await cache.put(d.url, await fetchWhole(d.url, d.size, (n) => onProgress(got + n, all), stop));
        got += d.size;
        onProgress(got, all);
      }
      if (pieces) {
        const whole = new Blob(await Promise.all(downloads.map(async (d) => (await cache.match(d.url))!.blob())));
        if (whole.size === size) await cache.put(url, new Response(whole, { headers: { "content-type": "application/octet-stream" } }));
        await Promise.all(downloads.map((d) => cache.delete(d.url)));
        if (whole.size !== size) throw new Error(`${path}: ${whole.size} of ${size} bytes`);
      }
    }
    got = before + size;
    onProgress(got, all);
  }
  await cache.put(LIST, new Response(text));
}
