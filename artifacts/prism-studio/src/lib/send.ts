import { useEffect, useState } from "react";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // The browsers inside other apps on Android refuse that, and still do it the old way.
    const field = document.createElement("textarea");
    field.value = text;
    field.style.cssText = "position: fixed; opacity: 0";
    document.body.append(field);
    field.select();
    const done = document.execCommand("copy");
    field.remove();
    if (!done) throw new Error("This browser doesn't copy");
  }
}

/**
 * Sends words and an address to someone, with the sheet a phone has for that. Without one they are copied, and `copied`
 * is true for a moment.
 */
export function useSend() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const wait = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(wait);
  }, [copied]);
  async function send(text: string, url: string) {
    try {
      if (navigator.share) return await navigator.share({ text, url });
      await copy(`${text} ${url}`);
      setCopied(true);
    } catch {
      // They closed the sheet, or nothing was copied.
    }
  }
  return { copied, send };
}
