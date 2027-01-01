import assert from "node:assert/strict";
import { test } from "node:test";
import { inAnotherApp, wayOut } from "./outside.ts";

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const PIXEL = "Mozilla/5.0 (Linux; Android 16; Pixel 10 Build/BP4A.251205.006; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/146.0.0.0 Mobile Safari/537.36";
const PLAY = "https://kids.fivestudy.com/play#deb";

/** What the browser inside each of them says it is, and how Play gets out of it. */
const INSIDE: [app: string, agent: string, out: string | null][] = [
  ["Threads", `${PHONE} Mobile/23C55 Barcelona 411.0.0.24.109 (iPhone18,3; iOS 26_2; en_US; en; scale=3.00; 1206x2622; IABMV/1)`, "barcelona://extbrowser/?url=https%3A%2F%2Fkids.fivestudy.com%2Fplay%23deb"],
  ["Instagram", `${PHONE} Mobile/23C55 Instagram 411.0.0.24.109 (iPhone18,3; iOS 26_2; en_US; en; scale=3.00; 1206x2622; IABMV/1)`, "instagram://extbrowser/?url=https%3A%2F%2Fkids.fivestudy.com%2Fplay%23deb"],
  ["Facebook", `${PHONE} Mobile/23C55 [FBAN/FBIOS;FBAV/541.0.0.41.69;FBBV/800000000;FBDV/iPhone18,3;FBMD/iPhone;FBSN/iOS;FBSV/26.2;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]`, `x-safari-${PLAY}`],
  ["X", `${PHONE} Mobile/23C55 Twitter for iPhone/11.50`, null],
  ["LinkedIn", `${PHONE} Mobile/23C55 [LinkedInApp]/9.31.1500`, `x-safari-${PLAY}`],
  ["LINE", `${PHONE} Mobile/23C55 Safari Line/15.21.0`, "https://kids.fivestudy.com/play?openExternalBrowser=1#deb"],
  ["KakaoTalk", `${PHONE} Mobile/23C55 KAKAOTALK/26.1.0 (INAPP)`, "kakaotalk://web/openExternal?url=https%3A%2F%2Fkids.fivestudy.com%2Fplay%23deb"],
  ["TikTok", `${PHONE} Mobile/23C55 musical_ly_43.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US BytedanceWebview/d8a21c6`, null],
  ["Instagram", `${PIXEL} Instagram 411.0.0.47.100 Android (36/16; 420dpi; 1080x2424; Google/google; Pixel 10; frankel; frankel; en_US; 800000000)`, "intent://kids.fivestudy.com/play#deb#Intent;scheme=https;end"],
  ["TikTok", `${PIXEL} trill_430104 JsSdk/1.0 NetType/WIFI Channel/googleplay BytedanceWebview/d8a21c6`, null],
  ["this app", PIXEL, null],
];
for (const [app, agent, out] of INSIDE) {
  test(`inside ${app} on ${/Android/.test(agent) ? "Android" : "an iPhone"}, Play ${out ? "opens the phone's own browser" : "stays"}`, () => {
    assert.equal(inAnotherApp(agent), app);
    assert.equal(wayOut(PLAY, agent), out);
  });
}

test("a browser is where it should be already", () => {
  for (const agent of [
    `${PHONE} Version/26.2 Mobile/15E148 Safari/604.1`,
    `${PHONE} CriOS/146.0.7000.20 Mobile/15E148 Safari/604.1`,
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15",
    "",
  ]) {
    assert.equal(inAnotherApp(agent), null, agent);
    assert.equal(wayOut(PLAY, agent), null, agent);
  }
});
