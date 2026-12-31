// The New Year card (/2027, and /2027-ko in Korean): somebody wakes Nora up, and sends her on.
// That it loads, fits and doesn't move is in smoke.spec.ts and rules.spec.ts, and what it shows before its scripts in first.spec.ts.
import type { Page } from "@playwright/test";
import { DEVICE_KEY, fakeSpeech, snap, watchErrors } from "./helpers";
import { expect, test } from "./fixtures";

type Sent = { text: string; url: string };
const sent = (page: Page) => page.evaluate(() => (window as unknown as { __sent?: Sent }).__sent);
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const from = (page: Page) => page.getByRole("textbox", { name: "From" });
/** Where Nora is, and how many beads lie about. */
const nora = (page: Page) => page.locator(".y-nora").evaluate((el) => { const { x, y, width } = el.getBoundingClientRect(); return [x, y + scrollY, width].map(Math.round); });
const beadsDown = (page: Page) =>
  page.locator(".y-rain").evaluate((el) => {
    const { width, height } = el as HTMLCanvasElement;
    const { data } = (el as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, width, height);
    let on = 0;
    for (let i = 3; i < data.length; i += 4) on += Number(data[i] > 200);
    return on / (width * height);
  });

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
  await page.addInitScript(() => {
    navigator.share = async (data) => void ((window as unknown as { __sent: unknown }).__sent = data);
    navigator.canShare = () => false;
  });
});

test("telling her wakes her up, it rains beads, and she can be sent on", async ({ page }, info) => {
  const errors = watchErrors(page);
  const asked: string[] = [];
  page.on("request", (request) => asked.push(decodeURIComponent(request.url()) + (request.postData() ?? "")));
  await page.goto("/2027/");
  await expect(page).toHaveTitle("Someone sent you a sheep.");
  await expect(title(page)).toHaveText("It's the year of the sheep.");
  await expect(page.getByText("Nobody has told her.")).toBeVisible();
  await expect(from(page)).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-dark", "");
  expect(await beadsDown(page)).toBe(0);
  await snap(page, info, "card-asleep", { allowScrollY: true });
  const stands = await nora(page);

  await page.getByRole("button", { name: "Tell her" }).click();
  await expect(title(page)).toHaveText("Happy New Year!");
  await expect(title(page)).toBeFocused();
  await expect(page.getByText("Now she knows.")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-dark", "");
  await expect.poll(() => beadsDown(page), { timeout: 15_000 }).toBeGreaterThan(0.02);
  expect(await nora(page)).toEqual(stands);
  await page.waitForTimeout(3500);
  await snap(page, info, "card-awake", { allowScrollY: true });

  // A tap on her, and there are more of them.
  const before = await beadsDown(page);
  await page.getByRole("button", { name: "Happy New Year!" }).click();
  await expect.poll(() => beadsDown(page)).toBeGreaterThan(before);

  await from(page).fill("Mina & Jun");
  await page.getByRole("button", { name: "Send it on" }).click();
  expect(await sent(page)).toEqual({ text: "Happy New Year! I'm sending you a sheep.", url: "https://kids.fivestudy.com/2027/#Mina%20%26%20Jun" });
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "As a picture" }).click();
  expect((await saved).suggestedFilename()).toBe("nora-2027.png");

  // The page says that we never see the name.
  expect(asked.filter((what) => /mina|jun/i.test(what) && !what.startsWith("blob:"))).toEqual([]);
  expect(errors).toEqual([]);
});

test("a card says who it is from, and a tap on her is enough", async ({ page }) => {
  await page.goto("/2027/#Mina%20%26%20Jun");
  await expect(title(page)).toHaveText("Mina & Jun sent you a sheep.");
  await expect(page.getByText("It's her year. Nobody has told her.")).toBeVisible();
  await page.getByRole("button", { name: "Wake Nora" }).click();
  await expect(page.getByText("From Mina & Jun, and from Nora.")).toBeVisible();
  // Nobody plays on this device, and it is somebody else's turn to write their name.
  await expect(from(page)).toHaveValue("");
  await page.keyboard.press("Tab");
  await expect(from(page)).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await sent(page)).toEqual({ text: "Happy New Year! I'm sending you a sheep.", url: "https://kids.fivestudy.com/2027/" });
});

test("whatever is in a link, the card only shows a name", async ({ page }) => {
  await page.goto(`/2027/#${encodeURIComponent('<img src=x onerror="document.title=1">')}`);
  await expect(title(page)).toHaveText("img srcx onerrordocument.tit sent you a sheep.");
  await expect(page.locator("main img[src='x']")).toHaveCount(0);
  await page.goto("/privacy/");
  await page.goto("/2027/#%E0%A4%A");
  await expect(title(page)).toHaveText("It's the year of the sheep.");
});

test("on a family's own device the card is from their children", async ({ page }) => {
  const child = { buddy: "bibo", progress: {}, nights: [], wool: {}, notes: [], revs: {}, profileRev: 1 };
  const save = {
    version: 2, accountId: null, wipePending: false, accountDeletePending: false, clock: 1, epoch: 0, aliases: {}, activeId: "a",
    children: [{ ...child, id: "a", name: "Mina" }, { ...child, id: "b", name: "Jun" }], deletedIds: [], parked: {},
  };
  await page.addInitScript(([key, saved]) => localStorage.setItem(key, saved), [DEVICE_KEY, JSON.stringify(save)]);
  await page.goto("/2027/");
  await page.getByRole("button", { name: "Tell her" }).click();
  await expect(from(page)).toHaveValue("Mina and Jun");
});

test("in Korean, with the name that came along", async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.goto(`/2027/#${encodeURIComponent("미나")}`);
  await page.getByRole("link", { name: "한국어" }).click();
  await expect(page).toHaveURL(new RegExp(`/2027-ko/#${encodeURIComponent("미나")}$`));
  await expect(title(page)).toHaveText("미나님이 양을 보냈어요.");
  await expect(page.locator(".y")).toHaveAttribute("lang", "ko");
  await page.getByRole("button", { name: "알려 주기" }).click();
  await expect(title(page)).toHaveText("새해 복 많이 받으세요!");
  await expect(page.getByText("미나, 그리고 노라 드림")).toBeVisible();
  await page.waitForTimeout(3500);
  await snap(page, info, "card-korean", { allowScrollY: true });
  await page.getByRole("textbox", { name: "이름" }).fill("할머니");
  await page.getByRole("button", { name: "보내기", exact: true }).click();
  expect(await sent(page)).toEqual({ text: "새해 복 많이 받으세요! 양 한 마리 보내요.", url: `https://kids.fivestudy.com/2027-ko/#${encodeURIComponent("할머니")}` });
  await expect(page.getByRole("link", { name: "해 보기" })).toHaveAttribute("href", "/play");
  expect(errors).toEqual([]);
});
