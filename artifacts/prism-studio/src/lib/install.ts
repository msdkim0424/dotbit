// Nora on the home screen, where a child can find her without a grown-up and an address.
interface Offer extends Event {
  prompt(): Promise<unknown>;
}

/** Opened from the home screen, not in the browser. */
export const onHomeScreen = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Opened inside Instagram, KakaoTalk and the like, from a link there. It can't reach a calendar or a home screen from in there. */
export const inAnotherApp = (agent = navigator.userAgent) => /FBAN|FBAV|Instagram|musical_ly|BytedanceWebview|Line\/|KAKAOTALK|NAVER\(|; wv\)/.test(agent);

/** Chrome asks by itself, once, soon after the page has loaded. This keeps the question for when it is wanted. */
let offer: Offer | null = null;
export function keepOffer() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    offer = e as Offer;
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
  });
}

/** An iPad says it is a Mac, but no Mac has a screen to touch. */
export const onApple = (agent = navigator.userAgent) => /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);

/** "ask": the browser can do it. "show": only they can, so they are shown where. null: not here, or it is there already. */
export function canInstall(): "ask" | "show" | null {
  if (onHomeScreen() || inAnotherApp()) return null;
  // A computer has no home screen.
  if (offer) return window.matchMedia("(pointer: coarse)").matches ? "ask" : null;
  return onApple() ? "show" : null;
}
export async function install() {
  const asked = offer;
  // It can be asked once.
  offer = null;
  await asked?.prompt();
}
