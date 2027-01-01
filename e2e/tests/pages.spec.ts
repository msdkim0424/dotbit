// The pages around the app: patterns for real beads (/make), a chart for the fridge (/chart), pages to colour (/color), which
// friend a child is like (/which), and one for each of Nora's friends about what they always do.
// That they load, fit and don't move is in smoke.spec.ts and rules.spec.ts.
import type { Page } from "@playwright/test";
import { fakeSpeech, freshStart, readActive, snap, watchErrors } from "./helpers";
import { expect, test } from "./fixtures";

const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

const beads = (page: Page, color: string) => page.locator(".m-how ul li").filter({ hasText: new RegExp(`^\\s*${color} \\d+$`) });

test("a pattern for each of them, and the page can start with any", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/make/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make Nora out of beads.");
  await expect(page).toHaveTitle(/fuse bead patterns to print/);
  await expect(page.getByRole("heading", { name: "466 beads" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Nora on a board of 29 by 29 pegs" })).toBeVisible();

  await page.getByRole("group", { name: "Pattern" }).getByRole("button", { name: "Deb" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make Deb out of beads.");
  await expect(page.getByRole("heading", { name: "341 beads" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How to make her" })).toBeVisible();
  // Only Nora has wool to paint.
  await expect(page.getByRole("group", { name: "Paint her wool" })).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe("#deb");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make Deb out of beads.");

  await page.goto("/make/#hank");
  await expect(page.getByRole("group", { name: "Pattern" }).getByRole("button", { name: "Hank" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "How to make him" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("her wool starts as the coat of the child on this device, and a finger paints it", async ({ page }) => {
  await page.addInitScript(([day]) => {
    const id = "11111111-1111-4111-8111-111111111111";
    localStorage.setItem("dotbit:device:v2", JSON.stringify({
      version: 2, clock: 1, activeId: id, children: [{ id, name: "Mina", buddy: "pip", nights: [day], wool: { [day]: 4 }, progress: {}, notes: [] }],
    }));
  }, [today]);
  await page.goto("/make/");
  // One night, one pink bead.
  await expect(beads(page, "Pink")).toBeVisible();
  await expect(beads(page, "Green")).toHaveCount(0);

  await page.getByRole("button", { name: "Green" }).click();
  await page.locator(".m-board").scrollIntoViewIfNeeded();
  const box = (await page.locator(".m-board").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.22);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.22, { steps: 12 });
  await page.mouse.up();
  await expect(beads(page, "Green")).toBeVisible();
  // A painted board still has as many beads.
  await expect(page.getByRole("heading", { name: "466 beads" })).toBeVisible();
  // Nothing of it goes into the child's own coat.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("dotbit:device:v2")!).children[0].wool)).toEqual({ [today]: 4 });

  await page.getByRole("button", { name: "Mix" }).click();
  // Only the light in her eyes stays white.
  await expect(beads(page, "White")).toHaveText(/White 2/);
});

test("the board is printed at its real size", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => void (window as unknown as { __prints: number }).__prints++;
  });
  await page.goto("/make/");
  await page.getByRole("button", { name: "Print" }).click();
  expect(await page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);

  await page.setViewportSize({ width: 794, height: 1123 });
  await page.emulateMedia({ media: "print" });
  // 29 pegs of 5 mm, and the line to check it with. CSS has 96 px to 25.4 mm.
  const mm = (px: number) => (px * 25.4) / 96;
  expect(mm((await page.locator(".m-board").boundingBox())!.width)).toBeCloseTo(145, 0);
  expect(mm((await page.locator(".m-foot i").boundingBox())!.width)).toBeCloseTo(50, 0);
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
  await expect(page.getByText("kids.fivestudy.com")).toBeVisible();
});

// ---------------------------------------------------------------------------
// A chart for the fridge
// ---------------------------------------------------------------------------

/** How much of the sheet isn't white. */
const inked = (page: Page) =>
  page.locator(".c-sheet").evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4 * 97) if (data[i] + data[i + 1] + data[i + 2] < 700) dark++;
    return dark / (data.length / (4 * 97));
  });

test("the chart has the name and the beads of the child it was opened for", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/chart/");
  await expect(page.getByRole("img", { name: /^My beads: Nora with a number in each of her 25 beads/ })).toBeVisible();
  await expect.poll(() => inked(page)).toBeGreaterThan(0.1);
  const empty = await inked(page);

  await page.evaluate((day) => {
    const kid = (id: string, name: string, nights: number[]) => ({ id, name, buddy: "pip", nights, wool: {}, progress: {}, notes: [] });
    localStorage.setItem("dotbit:device:v2", JSON.stringify({
      version: 2, clock: 1, activeId: "11111111-1111-4111-8111-111111111111",
      children: [kid("11111111-1111-4111-8111-111111111111", "Mina", []), kid("22222222-2222-4222-8222-222222222222", "Leo", [day - 3, day - 2, day - 1, day])],
    }));
    localStorage.setItem("dotbit:parent:selected", "22222222-2222-4222-8222-222222222222");
  }, today);
  await page.goto("/parent");
  await page.getByRole("link", { name: "Print Nora for the fridge Leo colors a bead every night." }).click();
  await expect(page).toHaveURL(/\/chart\/#22222222/);
  await expect(page.getByRole("img", { name: /^Leo's beads/ })).toBeVisible();
  await expect.poll(() => inked(page)).toBeGreaterThan(empty + 0.01);
  // After a night, it is for the child who has just played.
  await page.goto("/make/");
  await page.goto("/chart/");
  await expect(page.getByRole("img", { name: /^Mina's beads/ })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const path of ["/chart/", "/color/"]) test(`only the sheet of ${path} is printed, and it fits on one page of A4 and of Letter`, async ({ page, browserName }) => {
  await page.addInitScript(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => void (window as unknown as { __prints: number }).__prints++;
  });
  await page.goto(path);
  await expect.poll(() => inked(page)).toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Print" }).click();
  expect(await page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);
  if (browserName === "chromium") {
    for (const format of ["A4", "Letter"]) {
      const pages = (await page.pdf({ format, preferCSSPageSize: false })).toString("latin1").match(/\/Type\s*\/Page[^s]/g);
      expect(pages, format).toHaveLength(1);
    }
  }
  await page.setViewportSize({ width: 756, height: 1080 });
  await page.emulateMedia({ media: "print" });
  const box = (await page.locator(".c-sheet").boundingBox())!;
  expect((box.width * 25.4) / 96).toBeCloseTo(200, 0);
  expect((box.height * 25.4) / 96).toBeCloseTo(264, 0);
  await expect(page.getByRole("heading", { level: 1 })).toBeHidden();
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
  await expect(page.getByRole("contentinfo")).toBeHidden();
});

for (const [path, file] of [["/chart/", "nora-for-the-fridge.png"], ["/color/", "nora-dreams.png"]]) {
  test(`the sheet of ${path} can be sent as a picture`, async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => false;
    });
    await page.goto(path);
    await expect.poll(() => inked(page)).toBeGreaterThan(0.1);
    const saved = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save it as a picture" }).click();
    expect((await saved).suggestedFilename()).toBe(file);
  });
}

test("what helps can be kept as one picture", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => false;
  });
  await page.goto("/deb/");
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save these as a picture" }).click();
  expect((await saved).suggestedFilename()).toBe("what-helps-deb.png");
});

test.describe("inside KakaoTalk", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 26.1.0" });
  test("nothing can be printed, so the picture comes first", async ({ page }) => {
    for (const path of ["/chart/", "/color/"]) {
      await page.goto(path);
      await expect(page.getByRole("button", { name: /it as a picture$/ })).toHaveClass(/key-act/);
      await expect(page.getByRole("button", { name: "Print" })).toHaveCount(0);
    }
    await page.goto("/b-and-d/");
    await expect(page.getByRole("link", { name: "Open the PDF" })).toHaveClass(/key-act/);
    await expect(page.getByRole("button", { name: /Print/ })).toHaveCount(0);
  });
});

// An ad or a post opens in a browser inside the app it was in, and what a child plays there can't be found the next evening
// (src/lib/outside.ts). None of those apps are here, so nothing answers to their addresses.
const INSIDE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23C55";
const keep = (page: Page) => page.locator(".keep");

test.describe("inside Instagram", () => {
  test.use({ userAgent: `${INSIDE} Instagram 411.0.0.24.109 (iPhone18,3; iOS 26_2; en_US; en; scale=3.00; 1206x2622; IABMV/1)` });
  test("Play asks for the phone's own browser, and goes on in there when none opens", async ({ page }) => {
    const errors = watchErrors(page);
    const outside = (path: string) => new RegExp(`^instagram://extbrowser/\\?url=http[^&]*${encodeURIComponent(path)}`);
    await freshStart(page);
    await page.goto("/deb/");
    const play = page.locator(".f-top").getByRole("link", { name: "Play" });
    await expect(play).toHaveAttribute("href", outside("/play#deb"));
    await expect(page.getByRole("link", { name: "Remind me at 7:30 PM" })).toHaveAttribute("href", outside("/api/bedtime.ics?"));
    await play.click();
    await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);
    await expect(keep(page)).toHaveText("Open it in your browser to find Nora again tomorrow.");
    await expect(keep(page).getByRole("link")).toHaveAttribute("href", outside("/play#deb"));

    // Somebody who has played in here stays where her beads are.
    await page.getByLabel("Child's first name").fill("Ida");
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("heading", { name: "Hi Ida!" })).toBeVisible();
    await page.goto("/deb/");
    await expect(page.locator(".f-top").getByRole("link", { name: "Play" })).toHaveAttribute("href", "/play#deb");
    // Chrome says so when nothing opens.
    expect(errors.filter((text) => !text.includes("registered handler"))).toEqual([]);
  });
});

test.describe("inside TikTok", () => {
  test.use({ userAgent: `${INSIDE} musical_ly_43.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US BytedanceWebview/d8a21c6` });
  test("nothing opens another browser, so it says where to press, and the link can be sent", async ({ page }, info) => {
    await page.addInitScript(() => {
      navigator.share = async (what) => void ((window as unknown as { __sent: unknown }).__sent = what);
    });
    await freshStart(page);
    await page.goto("/viv/");
    await page.getByRole("button", { name: "Send myself the link" }).click();
    expect(await page.evaluate(() => (window as unknown as { __sent: unknown }).__sent)).toEqual({ text: "Ten minutes with Nora", url: "https://kids.fivestudy.com/play#viv" });
    await page.locator(".f-top").getByRole("link", { name: "Play" }).click();
    await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
    await expect(keep(page)).toHaveText("To find Nora again tomorrow, press ⋯ and Open in browser.");
    await snap(page, info, "56-inside-another-app");
  });
});

// ---------------------------------------------------------------------------
// Six pages for b and d
// ---------------------------------------------------------------------------

test("the six pages for b and d are printed together or one at a time, each on a page of its own", async ({ page, browserName }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => void (window as unknown as { __prints: number }).__prints++;
  });
  await page.goto("/deb/");
  await page.getByRole("link", { name: "Six pages to print for b and d" }).click();
  const sheets = page.getByRole("region", { name: "The six pages" }).locator("figure");
  await expect(sheets).toHaveCount(6);
  const onPaper = async (format: string) => (await page.pdf({ format, preferCSSPageSize: false })).toString("latin1").match(/\/Type\s*\/Page[^s]/g);
  const prints = () => page.evaluate(() => (window as unknown as { __prints: number }).__prints);

  await page.getByRole("button", { name: "Print all six" }).click();
  await expect.poll(prints).toBe(1);
  // The ones further down are only asked for now, and they have to be there before the paper is.
  for (const img of await sheets.locator("img").all()) expect(await img.evaluate((one: HTMLImageElement) => one.naturalWidth)).toBe(1600);
  if (browserName === "chromium") for (const format of ["A4", "Letter"]) expect(await onPaper(format), format).toHaveLength(6);

  await page.getByRole("button", { name: "Print Find b" }).click();
  await expect.poll(prints).toBe(2);
  await page.setViewportSize({ width: 756, height: 1080 });
  await page.emulateMedia({ media: "print" });
  await expect(sheets.nth(2)).toBeVisible();
  await expect(sheets.nth(0)).toBeHidden();
  const box = (await sheets.nth(2).locator("img").boundingBox())!;
  expect((box.width * 25.4) / 96).toBeCloseTo(200, 0);
  expect((box.height * 25.4) / 96).toBeCloseTo(264, 0);
  await expect(page.getByRole("heading", { level: 1 })).toBeHidden();
  // Once it is printed, all of them are back.
  if (browserName === "chromium") expect(await onPaper("A4")).toHaveLength(1);
  else await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(sheets.nth(0)).toBeVisible();
  expect(errors).toEqual([]);
});

test("the same pages are there as a PDF", async ({ page, request }) => {
  await page.goto("/b-and-d/");
  const pdf = await request.get((await page.getByRole("link", { name: "Open the PDF" }).getAttribute("href"))!);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("the six pages are there in Korean too, one press away", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/b-and-d/");
  await page.getByRole("link", { name: "한국어" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("b랑 d가 헷갈릴 때, 여섯 장.");
  await expect(page.locator(".k")).toHaveAttribute("lang", "ko");
  await expect(page.locator(".b-sheets figure")).toHaveCount(6);
  await expect(page.getByRole("button", { name: /^인쇄 / })).toHaveCount(6);
  await expect(page.getByRole("link", { name: "PDF 열기" })).toHaveAttribute("href", "/sheets/b-and-d-worksheets.pdf");
  await expect(page.getByRole("link", { name: "해 보기" })).toHaveAttribute("href", "/play#deb");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Six pages for b and d.");
  expect(errors).toEqual([]);
});

test("Deb's name turns into her bed, and back", async ({ page }) => {
  await page.goto("/b-and-d/");
  const post = () => page.locator(".bed-turn").first().evaluate((g) => Math.round(new DOMMatrix(getComputedStyle(g).transform).a * 10) / 10);
  await page.getByRole("button", { name: "Deb is asleep in her bed. Wake her up" }).click({ timeout: 8_000 });
  await expect(page.getByRole("button", { name: "Deb is awake. Send her to bed" })).toBeVisible();
  await expect.poll(post).toBe(-1);
  await page.getByRole("button", { name: "Deb is awake. Send her to bed" }).click();
  await expect.poll(post).toBe(1);
});

// ---------------------------------------------------------------------------
// Pages to colour
// ---------------------------------------------------------------------------

const toColor = (page: Page, name: string) => page.getByRole("img", { name: `A page to color: ${name} hidden in 177 beads`, exact: true });

test("what is on the beads and in the dream can be picked, and the address keeps it", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/color/");
  await expect(toColor(page, "Adding, with a frog")).toBeVisible();
  await expect.poll(() => inked(page)).toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "b or d" }).click();
  await expect(toColor(page, "b or d, with a frog")).toBeVisible();
  await expect(page).toHaveURL(/\/color\/#frog\/b-or-d$/);
  await page.getByRole("button", { name: "Deb" }).click();
  await expect(page.getByRole("button", { name: "Deb" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(toColor(page, "b or d, with Deb")).toBeVisible();
  // Any other address still has a page to color
  await page.goto("/color/#tent/taking");
  await expect(page.getByRole("img", { name: /^A page to color: Taking away, with / })).toBeVisible();
  await page.goto("/color/#%3Cimg%3E/nothing");
  await expect(page.getByRole("img", { name: /^A page to color: Adding, with / })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the page to color for a child has math on it that they can do", async ({ page }) => {
  await page.goto("/color/");
  await page.evaluate((day) => {
    const solid = { level: 2, recent: [{ day: day - 1, ok: true, finding: "count-on" }], step: 1, due: day + 3 };
    const note = { day, at: new Date().toISOString(), headline: "Leo played.", points: [{ label: "Tonight", text: "Nora dreams about a fox.", dream: { text: "fox", picture: "🦊" } }] };
    localStorage.setItem("dotbit:device:v2", JSON.stringify({
      version: 2, clock: 1, activeId: "22222222-2222-4222-8222-222222222222",
      children: [{ id: "22222222-2222-4222-8222-222222222222", name: "Leo", buddy: "pip", nights: [day], wool: {}, progress: { "add-cover": solid }, notes: [note] }],
    }));
  }, today);
  await page.goto("/parent");
  await page.getByRole("link", { name: "Print a page to color With math that Leo can do." }).click();
  await expect(page).toHaveURL(/\/color\/#fox\/adding$/);
  await expect(toColor(page, "Adding, with a fox")).toBeVisible();
});

test("every friend has a page to be found in", async ({ page }) => {
  for (const [from, name, to] of [
    ["/deb/", "Find Deb in a page of b and d.", "b or d, with Deb"],
    ["/hank/", "Find Hank in a page of adding.", "Adding, with Hank"],
    ["/jeff/", "Find Jeff in a page of numbers.", "Numbers, with Jeff"],
    ["/viv/", "Find Viv in a page of letters.", "b or d, with Viv"],
  ]) {
    await page.goto(from);
    await page.getByRole("link", { name }).click();
    await expect(toColor(page, to)).toBeVisible();
  }
});

// ---------------------------------------------------------------------------
// Which one is yours?
// ---------------------------------------------------------------------------

const answer = (page: Page, does: string) => page.locator(".w-keys").getByRole("button", { name: does, exact: true }).click();
const beadsUnder = (page: Page, who: string) => page.locator(`.w-${who} .bead[data-in]`);

test("four answers, and the friend with the most beads is yours", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    navigator.share = async (what) => void ((window as unknown as { __sent: unknown }).__sent = what);
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Which one is yours?" }).click();
  await expect(page).toHaveURL(/\/which\/$/);
  await expect(page.getByText("1 of 4")).toBeVisible();
  await expect(page.locator(".w-stage .bead[data-in]")).toHaveCount(0);
  const stage = async () => Math.round((await page.locator(".w-stage").boundingBox())!.y);
  const stands = await stage();

  await expect(page.getByText("You say “Shoes on, please.” And then?")).toBeVisible();
  await answer(page, "Already outside. In socks.");
  await expect(beadsUnder(page, "jeff")).toHaveCount(1);
  await expect(page.getByText("2 of 4")).toBeVisible();
  await expect(page.getByText("You say “Shoes on, please.” And then?")).toBeHidden();
  expect(await stage()).toBe(stands);
  await answer(page, "“How many would you like?”");
  await expect(page.getByText("3 of 4")).toBeVisible();
  await answer(page, "Signs it. Done.");
  await expect(page.getByText("4 of 4")).toBeVisible();
  await answer(page, "“It's about fish!” It says frogs.");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You have a Jeff.");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  for (const [who, beads] of [["hank", 0], ["viv", 1], ["deb", 1], ["jeff", 2]] as const) await expect(beadsUnder(page, who)).toHaveCount(beads);
  // They stand where they stood, and the page is Jeff's green now.
  expect(await stage()).toBe(stands);
  await expect(page.locator("html")).toHaveAttribute("data-dark", "");
  await page.getByRole("button", { name: "Send it" }).click();
  expect(await page.evaluate(() => (window as unknown as { __sent: unknown }).__sent)).toEqual({
    text: "We have a Jeff. Which one is yours?", url: "https://kids.fivestudy.com/a-jeff/",
  });
  const play = page.locator(".m-end").getByRole("link", { name: "Play" });
  await expect(play).toHaveAttribute("href", "/play#jeff");

  await page.getByRole("button", { name: "Do it again" }).click();
  await expect(page.getByText("1 of 4")).toBeVisible();
  await expect(page.locator(".w-stage .bead[data-in]")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-dark", "");
  expect(await stage()).toBe(stands);
  // One of each
  for (const [i, does] of ["On the wrong feet.", "“Nine!” There are six.", "One wrong letter. New card.", "“It's about fish!” It says frogs."].entries()) {
    await expect(page.getByText(`${i + 1} of 4`)).toBeVisible();
    await answer(page, does);
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You have all four.");
  await expect(play).toHaveAttribute("href", "/play");
  expect(errors).toEqual([]);
});

// What they got is in the preview of the link: see offline.spec.ts.
test("a link someone sent opens the questions", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => false;
  });
  await page.goto("/a-jeff/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Which one is yours?");
  // Two of one and two of another
  for (const [i, does] of ["The sock feels funny. Start again.", "“Green ones!”", "Reads out “Happy bananas!”", "“Again. From the beginning.”"].entries()) {
    await expect(page.getByText(`${i + 1} of 4`)).toBeVisible();
    await answer(page, does);
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Half Hank, half Viv.");
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "As a picture" }).click();
  expect((await saved).suggestedFilename()).toBe("which-one-is-yours.png");
  await page.getByRole("link", { name: "What helps a Viv" }).click();
  await expect(page).toHaveURL(/\/viv\/$/);
});

// ---------------------------------------------------------------------------
// Nora's friends
// ---------------------------------------------------------------------------

for (const { path, h1, title, wrong, right, who } of [
  { path: "hank", h1: "Hank counts everything from one.", title: /counts everything from one/, wrong: "3", right: "8", who: "Hank" },
  { path: "viv", h1: "Viv reads the first letter and guesses.", title: /reads the first letter/, wrong: "fish", right: "frog", who: "Viv" },
  { path: "deb", h1: "Deb mixes up b and d.", title: /mixes up b and d/, wrong: "b", right: "d", who: "Deb" },
  { path: "jeff", h1: "Jeff answers before he counts.", title: /guesses instead of counting/, wrong: "9", right: "6", who: "Jeff" },
]) {
  test(`/${path}: what helps, a puzzle that is judged like in the app, and the way on`, async ({ page }) => {
    const errors = watchErrors(page);
    await freshStart(page);
    await page.goto("/");
    await page.locator(`.k-${path}`).click();
    await expect(page).toHaveURL(new RegExp(`/${path}/$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    await expect(page).toHaveTitle(title);
    // An ad ends here: Play is there without scrolling, and so is a way to come back for it in the evening.
    await expect(page.locator(".f-top").getByRole("link", { name: "Play" })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Remind me at 7:30 PM" })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Remind me at 7:30 PM" })).toHaveAttribute("href", new RegExp(`^/api/bedtime\\.ics\\?from=20\\d{6}&at=1930&for=${path}$`));
    await expect(page.locator(".f-helps li")).toHaveCount(3);
    // Each of the three has its picture.
    await expect.poll(() => page.locator(".f-helps canvas").evaluateAll((all) => all.filter((canvas) => {
      const small = Object.assign(document.createElement("canvas"), { width: 30, height: 20 }).getContext("2d")!;
      small.drawImage(canvas as HTMLCanvasElement, 0, 0, 30, 20);
      return small.getImageData(0, 0, 30, 20).data.some((v) => v > 0);
    }).length)).toBe(3);
    for (const link of await page.locator(".f-from a").all()) expect(await link.getAttribute("href")).toMatch(/^https:\/\//);

    const puzzle = page.locator(".p");
    const says = puzzle.getByRole("status");
    const key = (name: string) => puzzle.locator(".p-keys").getByRole("button", { name, exact: true });
    const question = await says.textContent();
    await key(wrong).click();
    await expect(key(wrong)).toBeDisabled();
    await expect(says).not.toHaveText(question!);
    // A hint, and never the answer
    expect(await says.textContent()).not.toMatch(new RegExp(`\\b(it's|is|says) ${right}\\b`, "i"));
    const keys = await puzzle.locator(".p-keys").innerHTML();
    await key(right).click();
    // Praise, and then the next one by itself.
    await expect.poll(() => puzzle.locator(".p-keys").innerHTML(), { timeout: 8000 }).not.toBe(keys);
    await expect(puzzle.locator(".p-keys button:disabled")).toHaveCount(0, { timeout: 8000 });

    await page.getByRole("link", { name: `Make ${who} out of beads.` }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Make ${who} out of beads.`);
    await page.goBack();
    await page.locator(".f-try").getByRole("link", { name: "Play" }).click();
    await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);
    await page.getByLabel("Child's first name").fill("Ida");
    await page.getByRole("button", { name: "Start" }).click();
    // They came from this friend's page: Nora looks for what this one does, and nobody asks again.
    await expect(page.getByRole("heading", { name: "Hi Ida!" })).toBeVisible();
    expect((await readActive(page)).look).toMatchObject({ who: path });
    expect(errors).toEqual([]);
  });
}

// ---------------------------------------------------------------------------
// What do sheep dream about?
// ---------------------------------------------------------------------------

/** Scrolls so many dreams down, and waits until the picture is there. */
const dive = (page: Page, dreams: number) => page.evaluate((n) => window.scrollTo({ top: n * window.innerHeight * 0.8, behavior: "instant" }), dreams);
/** The colour in the top left corner of what is drawn. */
const corner = (page: Page) =>
  page.locator(".dive canvas").evaluate((canvas: HTMLCanvasElement) => [...canvas.getContext("2d")!.getImageData(4, 4, 1, 1).data].slice(0, 3).join(" "));

test("scrolling goes down from one dream into the next, until there is no more, and a count of them can be sent", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const sent: ShareData[] = [];
    Object.assign(window, { sent });
    Object.defineProperty(navigator, "share", { value: async (what: ShareData) => void sent.push(what), configurable: true });
  });
  await page.goto("/dream/");
  await expect(page.getByRole("heading", { level: 1, name: "What do sheep dream about?" })).toBeAttached();
  // Night around Nora, and yellow around Hank.
  await expect.poll(() => corner(page)).toBe("27 28 33");
  await page.getByRole("button", { name: "Scroll into her dream" }).click();
  const deep = (words: string) => page.getByRole("button", { name: `${words} deep. Send this to someone` });
  await expect(deep("1 dream")).toBeVisible();
  await expect.poll(() => corner(page)).toBe("255 194 51");
  await dive(page, 4);
  await expect(deep("4 dreams")).toBeVisible();
  await expect.poll(() => corner(page)).toBe("10 107 76");
  await deep("4 dreams").click();

  // All the way down, Nora is there with everyone on her.
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect(deep("100 dreams")).toBeVisible();
  await expect.poll(() => corner(page)).toBe("27 28 33");
  await deep("100 dreams").click();
  const url = "https://kids.fivestudy.com/dream/";
  expect(await page.evaluate(() => (window as unknown as { sent: ShareData[] }).sent)).toEqual([
    { text: "I'm 4 dreams deep in the head of a sheep. How far can you get?", url },
    { text: "I got to the end of what sheep dream about. It's 100 dreams deep.", url },
  ]);
  await expect(page.getByRole("link", { name: "FiveStudy Kids Ten minutes a night, ages 4 to 8" })).toHaveAttribute("href", "/");
  expect(errors).toEqual([]);
});

test("with less motion, one dream follows the other without falling into it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dream/");
  await expect.poll(() => corner(page)).toBe("27 28 33");
  await dive(page, 0.4);
  await page.waitForTimeout(300);
  expect(await corner(page), "still the first one").toBe("27 28 33");
  await dive(page, 0.6);
  await expect.poll(() => corner(page)).toBe("255 194 51");
});
