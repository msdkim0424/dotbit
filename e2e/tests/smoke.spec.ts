import { expect, test } from "./fixtures";
import { fakeSpeech, snap, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

for (const [path, name] of [
  ["/", "landing"],
  ["/parent", "parent"],
  ["/classic", "classic"],
  ["/privacy/", "privacy"],
  ["/terms/", "terms"],
  ["/make/", "make"],
  ["/chart/", "chart"],
  ["/color/", "color"],
  ["/b-and-d/", "b-and-d"],
  ["/b-and-d-ko/", "b-and-d-ko"],
  ["/dream/", "dream"],
  ["/2027/", "card"],
  ["/2027-ko/", "card-ko"],
  ["/which/", "which"],
  ["/a-jeff/", "which-sent"],
  ["/hank/", "hank"],
  ["/viv/", "viv"],
  ["/deb/", "deb"],
  ["/jeff/", "jeff"],
  ["/no-such-page", "unknown-path"],
] as const) {
  test(`${path} loads without console errors`, async ({ page }, info) => {
    const errors = watchErrors(page);
    const failed: string[] = [];
    page.on("requestfailed", (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
    const res = await page.goto(path);
    expect(res?.status()).toBeLessThan(400);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("#root")).not.toBeEmpty();
    await snap(page, info, `20-${name}`);
    info.annotations.push({ type: "h1", description: String(await page.locator("h1").first().textContent().catch(() => "(none)")) });
    expect(failed, "failed requests").toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("the tests themselves make no sound", async ({ page }) => {
  await page.goto("/");
  // Rendered to memory, not to the speakers: what a tone would have sounded like.
  const loudest = await page.evaluate(async () => {
    const ctx = new OfflineAudioContext(1, 4410, 44100);
    const tone = ctx.createOscillator();
    tone.connect(ctx.destination);
    tone.start();
    return Math.max(...(await ctx.startRendering()).getChannelData(0).map(Math.abs));
  });
  expect(loudest).toBe(0);
});
