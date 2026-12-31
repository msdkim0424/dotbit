import { useEffect, useState } from "react";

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
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
    } catch {
      // They closed the sheet.
    }
  }
  return { copied, send };
}
