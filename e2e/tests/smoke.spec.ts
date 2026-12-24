import { expect, test } from "@playwright/test";
import { fakeSpeech, snap, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

for (const [path, name] of [
  ["/", "landing"],
  ["/parent", "parent"],
  ["/classic", "classic"],
  ["/privacy", "privacy"],
  ["/terms", "terms"],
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
