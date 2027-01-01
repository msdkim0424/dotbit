// The parent page: signed out (everything on this device), and signed in against the stubbed API server in fixtures.ts.
import type { Page } from "@playwright/test";
import { audit, DEVICE_KEY, fakeSpeech, freshStart, playButton, playSession, snap, watchErrors } from "./helpers";
import { AUTH_KEY, expect, test, type StubAccount } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

const device = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), DEVICE_KEY);

async function addChild(page: Page, name: string, buddy = "Deb") {
  await page.getByLabel("Child's first name").fill(name);
  await page.getByRole("button", { name: new RegExp(`^${buddy}`) }).click();
  await page.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

/** The page says nothing about syncing unless there is a problem. */
async function synced(page: Page) {
  await expect(page.getByRole("status").filter({ hasText: /Not synced yet|Offline/ })).toHaveCount(0, { timeout: 15_000 });
}

/** Opens the sign-in screen from the header. */
const openSignIn = (page: Page) => page.locator(".site-header").getByRole("button", { name: "Sign in" }).click();
const signInLink = (page: Page) => page.getByRole("button", { name: "Email me a sign-in link" });

async function askForLink(page: Page, email: string) {
  await page.getByLabel("Your email").fill(email);
  await signInLink(page).click();
}

const goOffline = (page: Page, account: StubAccount) => account.setOffline(page.context(), true);
const goOnline = (page: Page, account: StubAccount) => account.setOffline(page.context(), false);

/**
 * Back online, does the page finish the waiting work by itself? Checked for 20 s without touching the page
 * (a soft check: a "no" is a finding, not the end of the test), then after a reload, which must finish it.
 */
async function finishesAfterReconnect(page: Page, done: () => boolean, what: string) {
  const started = Date.now();
  while (!done() && Date.now() - started < 20_000) await page.waitForTimeout(250);
  expect.soft(done(), `${what}: nothing was sent when the browser came back online (it waits for a reload or the next change)`).toBe(true);
  test.info().annotations.push({ type: "reconnect", description: `${what}: ${done() ? `done ${Date.now() - started} ms after reconnect` : "not done 20 s after reconnect"}` });
  if (!done()) {
    await page.reload();
    await expect.poll(done, { timeout: 20_000, message: `${what}: still not done after a reload` }).toBe(true);
  }
}

test.describe("signed out", () => {
  test("a new device: add a child, play from the parent page, and the night shows up here; nothing is sent anywhere", async ({ page, account }, info) => {
    const errors = watchErrors(page);
    await page.goto("/parent");
    await expect(page.getByRole("heading", { name: "Add your child" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Keep progress on every device/ })).toBeVisible();
    await snap(page, info, "50-parent-empty");
    await addChild(page, "Mina");
    await expect(page.getByText("Without an account, everything stays on this device.", { exact: false })).toBeVisible();
    await expect(page.getByText("No sessions yet this week")).toBeVisible();
    await snap(page, info, "51-parent-child");

    await page.getByRole("link", { name: /Start tonight's session/ }).click();
    await expect(page.getByRole("heading", { name: "Hi Mina!" })).toBeVisible();
    await playButton(page).click();
    await playSession(page, () => "right");
    await page.goto("/parent");
    await expect(page.getByText("1 of the last 7 nights")).toBeVisible();
    await snap(page, info, "52-parent-after-night");
    // A grown-up who asks for a second time gets a Nora who can be woken.
    await page.getByRole("link", { name: "Play again tonight" }).click();
    await playButton(page).click();
    await expect(page.locator("main[data-turn]")).toHaveAttribute("data-turn", "0");
    expect(account.log, "a signed-out device talked to the account server").toEqual([]);
    expect(errors).toEqual([]);
  });

  test("sign-in link: a bad address is refused, a good one is asked for", async ({ page, account }) => {
    await page.goto("/parent");
    await page.getByRole("button", { name: /^Keep progress on every device/ }).click();
    await expect(signInLink(page)).toBeDisabled();
    await askForLink(page, "mina@nowhere");
    await expect(page.getByRole("alert")).toContainText("doesn't look right");
    expect(account.linkEmails).toEqual([]);
    await askForLink(page, "parent@example.test");
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    expect(account.linkEmails).toEqual(["parent@example.test"]);
  });

  test("adding, changing and signing in are closed by the browser's back button, and the page is where it was", async ({ page }) => {
    await page.goto("/parent");
    await addChild(page, "Mina");
    const change = page.getByRole("button", { name: "Change Mina's name or buddy" });
    await change.scrollIntoViewIfNeeded();
    const down = await page.evaluate(() => window.scrollY);
    expect(down).toBeGreaterThan(0);
    for (const [row, heading] of [
      ["Change Mina's name or buddy", "Name and buddy"],
      ["Add a child", "Add a child"],
      ["Keep progress on every device", "Sign in or create an account"],
    ]) {
      const at = await page.evaluate(() => window.scrollY);
      await page.getByRole("button", { name: new RegExp(`^${row}`) }).click();
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      // The Back button on the screen does the same as the browser's.
      if (row === "Add a child") await page.getByRole("button", { name: "Back" }).click();
      else await page.goBack();
      await expect(page.getByRole("heading", { name: "Mina", level: 1 })).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(at - 200);
    }
    expect(new URL(page.url()).hash).toBe("");
  });

  test("the emailed code signs in on this device, even if the app was closed while the parent read the email", async ({ page, account }, info) => {
    const errors = watchErrors(page);
    await page.goto("/parent");
    await addChild(page, "Juno");
    await openSignIn(page);
    await askForLink(page, "parent@example.test");
    await expect(page.getByText("We sent a code to parent@example.test")).toBeVisible();
    await page.reload();
    const code = page.getByLabel("Six-digit code");
    const signIn = page.getByRole("button", { name: "Sign in", exact: true });
    await expect(signIn).toBeDisabled();
    await snap(page, info, "56-parent-code");
    await code.fill("000 000");
    await signIn.click();
    await expect(page.getByRole("alert")).toContainText("That code didn't work");
    const right = account.codes.get("parent@example.test")!;
    await code.fill(`${right.slice(0, 3)} ${right.slice(3)}`);
    await signIn.click();
    await expect(page.getByText("Signed in as parent@example.test")).toBeVisible();
    await synced(page);
    const parent = account.parent("parent@example.test");
    await expect.poll(() => account.family(parent.id).children.map((c) => c.name)).toEqual(["Juno"]);

    // Signed out again, it asks for an address, not for the code of an email already used.
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await openSignIn(page);
    await expect(signInLink(page)).toBeVisible();
    expect(errors.filter((e) => !e.includes("400"))).toEqual([]);
  });

  test("waiting for the code: a new email can be asked for", async ({ page, account }) => {
    await page.goto("/parent");
    await openSignIn(page);
    await askForLink(page, "typo@example.test");
    await page.getByRole("button", { name: "Send a new email" }).click();
    await askForLink(page, "parent@example.test");
    await expect(page.getByText("We sent a code to parent@example.test")).toBeVisible();
    expect(account.linkEmails).toEqual(["typo@example.test", "parent@example.test"]);
  });

  test("opening the emailed link signs in, takes the token out of the address, and works only once", async ({ page, context, account }) => {
    const errors = watchErrors(page);
    await page.goto("/parent");
    await addChild(page, "Ivy");
    const token = account.issueLink("parent@example.test");
    await page.goto(`/parent#signin=${token}`);
    await expect(page.getByText("Signed in as parent@example.test")).toBeVisible();
    expect(new URL(page.url()).hash, "the token is taken out of the address").toBe("");
    await synced(page);
    const parent = account.parent("parent@example.test");
    await expect.poll(() => account.family(parent.id).children.map((c) => c.name)).toEqual(["Ivy"]);

    // The same link again, on another browser: refused, and that browser says so.
    const other = await context.browser()!.newContext();
    await account.attach(other);
    const page2 = await other.newPage();
    await page2.goto(`/parent#signin=${token}`);
    await expect(page2.getByRole("alert")).toContainText("expired or was already used");
    await expect(signInLink(page2)).toBeVisible();
    await other.close();
    expect(errors).toEqual([]);
  });

  test("delete a child's data: asks first, Keep it keeps it, Delete removes it from this device", async ({ page }) => {
    await page.goto("/parent");
    await addChild(page, "Theo", "Hank");
    await page.getByRole("button", { name: "Delete Theo's data" }).click();
    await page.getByRole("button", { name: "Keep it" }).click();
    await expect(page.getByRole("heading", { name: "Theo", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Delete Theo's data" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Add your child" })).toBeVisible();
    expect((await device(page)).children).toEqual([]);
  });

  test("two children: switch between them, rename one", async ({ page }) => {
    await page.goto("/parent");
    await addChild(page, "Ada", "Jeff");
    await page.getByRole("button", { name: "Add a child" }).click();
    await expect(page.getByRole("heading", { name: "Add a child" })).toBeVisible();
    await addChild(page, "Noor", "Viv");
    await page.getByRole("navigation", { name: "Children" }).getByRole("button", { name: /Ada/ }).click();
    await expect(page.getByRole("heading", { name: "Ada", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Change Ada's name or buddy" }).click();
    await page.getByLabel("Child's first name").fill("Ada Rose");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: "Ada Rose", level: 1 })).toBeVisible();
    expect((await device(page)).children.map((c: { name: string }) => c.name).sort()).toEqual(["Ada Rose", "Noor"]);
  });
});

test.describe("signed in (stubbed account)", () => {
  test("signing in sends this device's child to the account; the page shows who is signed in", async ({ page, context, account }, info) => {
    const errors = watchErrors(page);
    await page.goto("/parent");
    await addChild(page, "Mina");
    const parent = await account.signIn(context);
    await page.reload();
    await expect(page.getByText(`Signed in as ${parent.email}`)).toBeVisible();
    await synced(page);
    await expect.poll(() => account.family(parent.id).children.map((c) => c.name)).toEqual(["Mina"]);
    await expect(page.getByText(`Signed in as ${parent.email}`)).toBeVisible();
    await snap(page, info, "53-parent-signed-in");
    expect(errors).toEqual([]);
  });

  test("sign out keeps the children on this device; the account keeps them too", async ({ page, context, account }) => {
    const parent = await account.signIn(context);
    await page.goto("/parent");
    await expect(page.getByRole("heading", { name: "Add your child" })).toBeVisible();
    await addChild(page, "Ola");
    await synced(page);
    await expect.poll(() => account.family(parent.id).children.length).toBe(1);
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.getByText("Without an account, everything stays on this device.", { exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ola", level: 1 })).toBeVisible();
    expect(account.log.some((l) => l.startsWith("POST /api/auth/signout"))).toBe(true);
    expect(account.family(parent.id).children.map((c) => c.name)).toEqual(["Ola"]);
    expect(await page.evaluate((k) => localStorage.getItem(k), AUTH_KEY)).toBeNull();
  });

  test("sign out and remove from this device: only once synced; the family comes back on the next sign-in", async ({ page, context, account }, info) => {
    const parent = await account.signIn(context);
    await page.goto("/parent");
    await addChild(page, "Ravi", "Hank");
    await synced(page);
    const forget = page.getByRole("button", { name: "Sign out and remove from this device" });
    await expect(forget).toBeEnabled({ timeout: 15_000 });
    await forget.click();
    await expect(page.getByRole("heading", { name: "Add your child" })).toBeVisible();
    await snap(page, info, "54-parent-after-forget");
    expect((await device(page)).children).toEqual([]);
    expect(account.family(parent.id).children.map((c) => c.name)).toEqual(["Ravi"]);

    // Sign in again with an emailed link, and the family comes back from the account.
    await page.goto(`/parent#signin=${account.issueLink(parent.email)}`);
    await expect(page.getByRole("heading", { name: "Ravi", level: 1 })).toBeVisible({ timeout: 15_000 });
  });

  test("offline: the header says so, and 'remove from this device' is not offered", async ({ page, context, account }, info) => {
    const parent = await account.signIn(context);
    await page.goto("/parent");
    await addChild(page, "Lea");
    await expect.poll(() => account.family(parent.id).children.length).toBe(1);
    await synced(page);
    await goOffline(page, account);
    // Make a change so there is something to send.
    await page.getByRole("button", { name: "Change Lea's name or buddy" }).click();
    await page.getByLabel("Child's first name").fill("Leah");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status").filter({ hasText: /Offline, saved here|Not synced yet/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Sign out and remove from this device" })).toBeDisabled();
    await snap(page, info, "55-parent-offline");
    info.annotations.push({ type: "status", description: (await page.getByRole("status").allInnerTexts()).join(" | ") });
    await goOnline(page, account);
    await finishesAfterReconnect(page, () => account.family(parent.id).children.some((c) => c.name === "Leah"), "an offline rename");
  });

  test("delete my account while offline: gone from this device at once, shown as pending, finished when back online", async ({ page, context, account }, info) => {
    const parent = await account.signIn(context);
    await page.goto("/parent");
    await addChild(page, "Sami");
    await synced(page);
    await expect.poll(() => account.family(parent.id).children.length).toBe(1);

    await goOffline(page, account);
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(page.getByRole("alertdialog")).toContainText(parent.email);
    await expect(page.getByRole("alertdialog")).toContainText("Sami");
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete my account" }).click();
    await expect(page.getByText("Your account will be deleted as soon as this device is back online")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sami", level: 1 })).toHaveCount(0);
    await snap(page, info, "56-parent-delete-pending");
    expect((await device(page)).children).toEqual([]);
    expect((await device(page)).accountDeletePending).toBe(true);
    // Still there: the account hasn't heard yet.
    expect(account.parents.has(parent.id)).toBe(true);

    await goOnline(page, account);
    await finishesAfterReconnect(page, () => account.deletedAccounts.includes(parent.email), "an offline 'Delete my account'");
    // Signed out, with no children left: the page offers to add a child and to sign in.
    await expect(page.getByRole("heading", { name: "Add your child" })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".site-header").getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sami", level: 1 })).toHaveCount(0);
    await snap(page, info, "57-parent-after-delete");
  });

  test("delete every child's data while offline: shown as pending, wiped in the account when back online", async ({ page, context, account }) => {
    const parent = await account.signIn(context);
    await page.goto("/parent");
    await addChild(page, "Ivo");
    // With one child, "Delete Ivo's data" is the same thing.
    await expect(page.getByRole("button", { name: /^Delete every child's data/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Add a child" }).click();
    await addChild(page, "Una", "Jeff");
    await synced(page);
    await expect.poll(() => account.family(parent.id).children.length).toBe(2);
    await goOffline(page, account);
    await page.getByRole("button", { name: "Delete every child's data, keep the account" }).click();
    await page.getByRole("button", { name: "Delete every child's data", exact: true }).click();
    await expect(page.getByText("already gone from this device")).toBeVisible();
    expect(account.family(parent.id).children.length).toBe(2);
    await goOnline(page, account);
    await finishesAfterReconnect(page, () => account.family(parent.id).children.length === 0, "an offline 'Delete every child's data'");
    expect(account.parents.has(parent.id)).toBe(true);
  });
});

test("a child added while the first sync after sign-in is still running reaches the account", async ({ page, context, account }) => {
  const parent = await account.signIn(context);
  await page.goto("/parent");
  await addChild(page, "Juno");
  await synced(page);
  await expect
    .poll(() => account.family(parent.id).children.map((c) => c.name), { timeout: 20_000, message: "the new child never reached the account" })
    .toEqual(["Juno"]);
});

test.describe("a picture of Nora to send", () => {
  const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
  const written = (page: Page) => page.evaluate(() => (window as unknown as { __written: string[] }).__written.join(" | "));
  test.beforeEach(async ({ page }) => {
    // Every word that is put on a picture
    await page.addInitScript(() => {
      const all: string[] = [];
      (window as unknown as { __written: string[] }).__written = all;
      const put = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text: string, ...rest: [number, number, number?]) {
        if (this.canvas.height === 1350) all.push(text);
        return put.call(this, text, ...rest);
      };
    });
    await freshStart(page, { child: { name: "Mina", buddy: "mochi" }, progress: {}, nights: [today - 2, today - 1, today], notes: [] });
  });

  test("on a phone it goes to the sheet that sends things, with how many nights and not whose", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async (data) => void ((window as unknown as { __sent: File[] }).__sent = data!.files!);
    });
    await page.goto("/parent");
    await page.getByRole("button", { name: "Share a picture of Nora" }).click();
    const sent = () => page.evaluate(async () => {
      const [file] = (window as unknown as { __sent?: File[] }).__sent ?? [];
      if (!file) return null;
      const { width, height } = await createImageBitmap(file);
      return { name: file.name, type: file.type, width, height, big: file.size > 50_000 };
    });
    await expect.poll(sent).toEqual({ name: "nora-3-nights.png", type: "image/png", width: 1080, height: 1350, big: true });
    expect(await written(page)).toContain("3 nights | A bead for each one.");
    expect(await written(page)).not.toContain("Mina");
  });

  test("elsewhere it is saved", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "canShare", { value: undefined }));
    await page.goto("/parent");
    const saved = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save a picture of Nora" }).click();
    expect((await saved).suggestedFilename()).toBe("nora-3-nights.png");
  });
});

test.describe("a bit like one of Nora's friends", () => {
  const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
  const saved = (list: [finding: string, daysAgo: number][]) => ({
    level: 1, step: -1, due: null, recent: list.map(([finding, ago]) => ({ day: today - ago, ok: !["guess", "mirror"].includes(finding), finding })),
  });
  const mina = (progress: Record<string, unknown>) => ({ child: { name: "Mina", buddy: "bibo" }, progress, nights: [today - 9, today - 1], notes: [] });

  test("the page says which, how often, and what helps; the child is never told", async ({ page }, info) => {
    await freshStart(page, mina({ "add-see": saved([["guess", 0], ["guess", 1], ["knew-it", 1]]), "one-more": saved([["guess", 2], ["guess", 2]]) }));
    await page.goto("/parent");
    const block = page.getByRole("region", { name: "Mina is a bit like Jeff" });
    await expect(block).toContainText("Jeff answers before he counts.So did Mina, 4\u00a0times in the last 7\u00a0days.");
    await snap(page, info, "a-bit-like-jeff");
    await block.getByRole("link").click();
    await expect(page).toHaveURL(/\/jeff\/$/);
    await expect(page.getByRole("heading", { name: "What helps" })).toBeVisible();
    await page.goto("/play");
    await expect(page.getByText("Mina").first()).toBeVisible();
    await expect(page.getByText("a bit like")).toHaveCount(0);
  });

  test("when it has stopped, that is what it says, and there is nothing to help with", async ({ page }) => {
    await freshStart(page, mina({ "first-letter": saved([["mirror", 9], ["mirror", 9], ["heard-all", 3], ["heard-all", 3], ["heard-all", 1], ["heard-all", 0]]) }));
    await page.goto("/parent");
    const block = page.getByRole("region", { name: "Mina was a bit like Deb" });
    await expect(block).toContainText("The week before, Mina turned letters round twice.Hardly at all since.");
    await expect(block.getByRole("link")).toHaveCount(0);
  });

  test("some weeks it is nobody", async ({ page }) => {
    await freshStart(page, mina({ count: saved([["count-all", 0], ["count-all", 0], ["count-all", 1], ["guess", 1]]) }));
    await page.goto("/parent");
    await expect(page.getByRole("heading", { name: "What Mina knows" })).toBeVisible();
    await expect(page.getByText("a bit like")).toHaveCount(0);
  });
});

test.describe("what Nora looks for", () => {
  const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
  const night = (n: number, chances: number, did: number, ago: number) => ({
    headline: "Mina played for 9 minutes and tried 12 puzzles.", day: today - ago, at: new Date(Date.now() - ago * 86_400_000).toISOString(),
    points: [{ label: "Does Mina mix up b and\u00a0d?", text: "Twice.", saw: { who: "deb", night: n, chances, did } }, { label: "Going well", text: "Worked well on counting." }],
  });
  const mina = (notes: unknown[]) => ({ child: { name: "Mina", buddy: "bibo" }, progress: {}, nights: [today - 1], notes });

  test("a parent says which friend they are like, changes their mind, and asks for nothing", async ({ page }, info) => {
    await freshStart(page, mina([]));
    await page.goto("/parent");
    const ask = page.getByRole("region", { name: "Which one sounds like Mina?" });
    await expect(ask).toContainText("After three nights she tells you how often it\u00a0happened.");
    expect((await snap(page, info, "53-which-one")).filter((i) => i.kind !== "page-overflow-y")).toEqual([]);
    await ask.getByRole("button", { name: /^Hank/ }).click();
    const looked = page.getByRole("region", { name: "Does Mina count everything from one?" });
    await expect(looked).toContainText("Nora is looking.Three nights to go.");
    await expect(looked.getByRole("link", { name: /What helps/ })).toHaveAttribute("href", "/hank/");
    await expect(ask).toHaveCount(0);

    await looked.getByRole("button", { name: "Look for something else" }).click();
    await expect(page).toHaveURL(/#look$/);
    await page.goBack();
    await expect(looked).toBeVisible();
    await looked.getByRole("button", { name: "Look for something else" }).click();
    await page.getByRole("button", { name: /^Jeff/ }).click();
    await expect(page.getByRole("region", { name: "Does Mina answer before counting?" })).toBeVisible();
    await page.getByRole("button", { name: "Look for something else" }).click();
    await page.getByRole("button", { name: "None of these" }).click();
    await expect(page.getByRole("heading", { name: "What Mina knows" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^(Does Mina|Which one)/ })).toHaveCount(0);
    // It isn't asked again, but can still be found.
    await page.reload();
    await expect(page.getByRole("heading", { name: /^(Does Mina|Which one)/ })).toHaveCount(0);
    await page.getByRole("button", { name: /^Have Nora look for something/ }).click();
    await page.getByRole("button", { name: /^Viv/ }).click();
    await expect(page.getByRole("region", { name: "Does Mina read the first letter and guess?" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Have Nora look for something/ })).toHaveCount(0);
  });

  test("after three nights there is an answer, with a bead for each time it happened", async ({ page }, info) => {
    await page.addInitScript(() => {
      navigator.share = async (what) => void ((window as unknown as { __sent: unknown }).__sent = what);
    });
    await freshStart(page, mina([night(1, 3, 2, 4), night(2, 3, 1, 3), night(3, 3, 2, 1)]));
    await page.goto("/parent");
    const looked = page.getByRole("region", { name: "Does Mina mix up b and d?" });
    await expect(looked.getByRole("heading", { level: 3 })).toHaveText("Yes, often.");
    await expect(looked).toContainText("In three nights: 5\u00a0of\u00a09 times with b or\u00a0d.Nora looks again in two weeks.");
    await expect(looked.getByRole("listitem")).toHaveText(["Night 12 of 3", "Night 21 of 3", "Night 32 of 3"]);
    await expect(looked.locator(".well")).toHaveCount(9);
    await expect(looked.locator(".well[data-lit]")).toHaveCount(5);
    expect((await snap(page, info, "54-yes-often")).filter((i) => i.kind !== "page-overflow-y")).toEqual([]);
    // What they can send says nothing about the child.
    await looked.getByRole("button", { name: /^Tell a friend you have a Deb/ }).click();
    expect(await page.evaluate(() => (window as unknown as { __sent: unknown }).__sent)).toEqual({
      text: "We have a Deb. Which one is yours?", url: "https://kids.fivestudy.com/a-deb/",
    });
    // Closed, an earlier night says what went well, not one part of the answer.
    await expect(page.locator(".nights .gist").first()).toHaveText("Worked well on counting.");
  });

  test("two weeks later she looks again, and when it never happened she has nothing more to say", async ({ page }) => {
    await freshStart(page, mina([night(1, 3, 2, 19), night(2, 3, 1, 18), night(3, 3, 2, 17)]));
    await page.goto("/parent");
    const looked = page.getByRole("region", { name: "Does Mina mix up b and d?" });
    await expect(looked).toContainText("Nora is looking again.Three nights to go.Last time it was 5 of 9 times with b or\u00a0d.");
    await page.evaluate(([key, list]) => {
      const d = JSON.parse(localStorage.getItem(key as string)!);
      d.children[0].notes = list;
      localStorage.setItem(key as string, JSON.stringify(d));
    }, [DEVICE_KEY, [night(1, 3, 0, 19), night(2, 3, 1, 18), night(3, 3, 0, 17)]] as const);
    await page.reload();
    await expect(page.getByRole("region", { name: "Which one sounds like Mina?" })).toBeVisible();
    await expect(looked).toHaveCount(0);
  });
});

test("every skill has plain words, a name's tails aren't cut, the Privacy link is 48px", async ({ page }) => {
  await page.goto("/parent");
  await addChild(page, "Peggy", "Viv");
  const all: string[] = await page.evaluate(async () => (await import(/* @vite-ignore */ "/src/session/engine.ts")).ALL_SKILLS);
  // What the page would show if a skill had no words: its id with dashes as spaces, capitalised.
  const fallback = new Set(all.map((id) => { const p = id.replace(/[-_]+/g, " ").trim(); return p.charAt(0).toUpperCase() + p.slice(1); }));
  const knows = page.getByRole("region", { name: "What Peggy knows" });
  await expect(knows).toBeVisible();
  // Math, Reading and Writing are closed at first: open them all, as a parent would.
  const summaries = knows.locator("summary");
  for (let i = 0; i < (await summaries.count()); i++) await summaries.nth(i).click();
  const issues = (await audit(page, { root: "section[aria-labelledby=knows]" })).filter((i) => i.kind !== "page-overflow-y");
  expect(issues, "layout problems in the skill list").toEqual([]);
  const rows = await knows.getByRole("listitem").evaluateAll((lis) => lis.map((li) => li.querySelector("p")?.textContent?.trim() ?? ""));
  expect(rows.length, "one row per skill").toBe(all.length);
  expect(rows.filter((r) => fallback.has(r)), "skills shown by their code names").toEqual([]);

  // The tails of "Peggy" hang below the line: nothing cuts them off, and they end above the next line.
  const tails = await page.getByRole("heading", { name: "Peggy", level: 1 }).evaluate((h) => ({
    overflow: getComputedStyle(h).overflow,
    end: h.getBoundingClientRect().top + h.scrollHeight,
    next: h.nextElementSibling!.getBoundingClientRect().top,
  }));
  expect(tails.overflow).toBe("visible");
  expect(tails.end, "the name runs into the line below").toBeLessThanOrEqual(tails.next + 1);

  const privacy = await page.getByRole("link", { name: "Privacy" }).last().boundingBox();
  expect(privacy!.height, "Privacy link height").toBeGreaterThanOrEqual(47.5);
});

test("nothing is saved here any more, as after a week away on an iPhone: the family comes back from the account", async ({ page, context, account }, info) => {
  const errors = watchErrors(page);
  const parent = await account.signIn(context);
  await page.goto("/parent");
  await addChild(page, "Mina");
  await synced(page);
  await expect.poll(() => account.family(parent.id).children.length).toBe(1);

  // The account is a second away.
  await context.route("**/api/auth/me", async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.fallback();
  });
  // From a page where nothing is running that would save it again.
  const forget = async () => {
    await page.goto("/robots.txt");
    await page.evaluate(() => localStorage.clear());
  };
  await forget();
  await page.goto("/play");
  await expect(page.getByRole("status")).toHaveText("Nora is on her way…");
  await snap(page, info, "56-on-her-way");
  await expect(page.getByRole("heading", { name: "Hi Mina!" })).toBeVisible();
  await forget();
  await page.goto("/parent");
  await expect(page.getByRole("heading", { name: "Mina", level: 1 })).toBeVisible();
  await expect(page.getByText(`Signed in as ${parent.email}`)).toBeVisible();
  expect(errors).toEqual([]);

  // The sign-in is over too: a new start.
  await forget();
  account.endSessions();
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Who's playing?" })).toBeVisible();
});

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";
const home = (page: Page) => page.getByRole("button", { name: "Put Nora on the home screen" });
const remind = (page: Page) => page.getByRole("link", { name: /^Remind me at 7:30 PM every day/ });

test.describe("on an iPhone", () => {
  test.use({ userAgent: IPHONE });
  test("a reminder for their own calendar, and Nora on the home screen once her beads are in an account", async ({ page, context, account }, info) => {
    await page.goto("/parent");
    await addChild(page, "Mina");
    await expect(remind(page)).toHaveAttribute("href", /^\/api\/bedtime\.ics\?from=20\d{6}&at=1930$/);
    await expect(home(page)).toHaveCount(0);

    await account.signIn(context);
    await page.reload();
    await home(page).click();
    const how = page.getByRole("dialog", { name: "Put Nora on the home screen" });
    await expect(how.getByRole("listitem")).toHaveText([/^Press Share in your browser/, /^Press Add to Home Screen/]);
    await snap(page, info, "55-add-to-home");
    await how.getByRole("button", { name: "Done" }).click();
    await expect(how).toBeHidden();
  });
});

test.describe("inside Instagram on an iPhone", () => {
  test.use({ userAgent: IPHONE.replace(/ Version.*/, " Mobile/15E148 Instagram 410.0.0.1") });
  test("no calendar and no home screen are offered, because neither can be reached", async ({ page, context, account }) => {
    await account.signIn(context);
    await page.goto("/parent");
    await addChild(page, "Mina");
    await expect(page.getByRole("button", { name: "Add a child" })).toBeVisible();
    await expect(home(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Remind me/ })).toHaveCount(0);
  });
});
