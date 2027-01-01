// Instagram, TikTok, KakaoTalk and the like open a link in a browser of their own. What a child plays in there stays in
// there: the next evening, in Safari, Nora's wool is white again. So a link to play leaves for the phone's own browser, where
// there is a way. Each of these worked on a real phone (the table of December 2026 in github.com/shalanah/inapp-debugger), but
// most are not written down by the app itself and can stop any day. When nothing happens, it goes on in there.
import { useState } from "react";

type Way = (url: string) => string;
const asking = (app: string): Way => (url) => app + encodeURIComponent(url);
const safari: Way = (url) => `x-safari-${url}`;
const intent: Way = (url) => `intent://${url.split("://")[1]}#Intent;scheme=${url.split("://")[0]};end`;
const kakao = asking("kakaotalk://web/openExternal?url=");
/** LINE's own: developers.line.biz, "Opening a URL in an external browser". */
const line: Way = (url) => {
  const out = new URL(url);
  out.searchParams.set("openExternalBrowser", "1");
  return out.href;
};

/** What each of them calls itself to a page, what people call it, and the way out on an iPhone and on Android. */
const APPS: [says: RegExp, app: string, iphone?: Way, android?: Way][] = [
  // Threads says Instagram too, and Messenger says Facebook.
  [/Barcelona/, "Threads", asking("barcelona://extbrowser/?url="), intent],
  [/Instagram/, "Instagram", asking("instagram://extbrowser/?url="), intent],
  [/Messenger|MESSENGER|Orca/, "Messenger", asking("fb-messenger://extbrowser/?url="), intent],
  [/FBAN|FBAV|FB_IAB/, "Facebook", safari, intent],
  [/musical_ly|BytedanceWebview|trill/, "TikTok"],
  [/KAKAOTALK/, "KakaoTalk", kakao, kakao],
  [/Line\//, "LINE", line, line],
  [/NAVER\(/, "Naver", undefined, intent],
  [/Twitter/, "X"],
  [/Snapchat/, "Snapchat"],
  [/Pinterest/, "Pinterest"],
  [/LinkedInApp/, "LinkedIn", safari],
  [/MicroMessenger/, "WeChat"],
  [/GSA\//, "Google", safari],
  // Some other app on Android. Where nobody thought of an intent, pressing one shows a page with an error.
  [/; wv\)/, "this app"],
];

/** The app whose browser this is, or null in a real one. From in there nobody reaches a calendar, a printer or a home screen. */
export const inAnotherApp = (agent = navigator.userAgent): string | null => APPS.find(([says]) => says.test(agent))?.[1] ?? null;

/** The address that opens `url` in the phone's own browser. null where nothing does, and only their own menu can. */
export function wayOut(url: string, agent = navigator.userAgent): string | null {
  const [, , iphone, android] = APPS.find(([says]) => says.test(agent)) ?? [];
  return (/Android/.test(agent) ? android : iphone)?.(url) ?? null;
}

/** Somebody has played in here already, so in here is where Nora's beads are. */
function beadsInHere() {
  try {
    return /"children":\[\{/.test(localStorage.getItem("dotbit:device:v2") ?? "");
  } catch {
    return false;
  }
}

/** How long an app may take to open a browser. Its timers stand still while it is in the back, so a late one means it worked. */
const WAIT = 1500;
function goOnInHere(url: string) {
  const pressed = Date.now();
  let left = false;
  const leaves = () => {
    left = true;
  };
  window.addEventListener("pagehide", leaves, { once: true });
  document.addEventListener("visibilitychange", leaves, { once: true });
  setTimeout(() => {
    window.removeEventListener("pagehide", leaves);
    document.removeEventListener("visibilitychange", leaves);
    if (!left && Date.now() - pressed < WAIT + 800) window.location.assign(url);
  }, WAIT);
}

/** For a link to play: out of another app the first time it is pressed, and after that a link like any other. */
export function useWayOut(to: string): { href: string; onClick?: () => void } {
  const [tried, setTried] = useState(false);
  const out = !tried && inAnotherApp() && !beadsInHere() ? wayOut(new URL(to, window.location.href).href) : null;
  if (!out) return { href: to };
  return {
    href: out,
    onClick: () => {
      // The browser reads the address once this is done, so it changes after that.
      setTimeout(() => setTried(true));
      goOnInHere(to);
    },
  };
}
