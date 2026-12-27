// The parent page: signed out (everything on this device), and signed in against the stubbed API server in fixtures.ts.
import type { Page } from "@playwright/test";
import { audit, DEVICE_KEY, fakeSpeech, playButton, playSession, snap, watchErrors } from "./helpers";
import { AUTH_KEY, expect, test, type StubAccount } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await fakeSpeech(page);
});

const device = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), DEVICE_KEY);

async function addChild(page: Page, name: string, buddy = "Mochi") {
  await page.getByLabel("Child's first name").fill(name);
  await page.getByRole("button", { name: new RegExp(`^${buddy}`) }).click();
  await page.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

/** Waits until the sync has finished and the page says it is in step (no "Syncing…" chip, no problem). */
async function synced(page: Page) {
  await expect(page.getByRole("status").filter({ hasText: /Syncing|Not synced yet|Offline/ })).toHaveCount(0, { timeout: 15_000 });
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
    await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible();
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
    await expect(page.getByRole("link", { name: /Play again tonight/ })).toBeVisible();
    await snap(page, info, "52-parent-after-night");
    expect(account.log, "a signed-out device talked to the account server").toEqual([]);
    expect(errors).toEqual([]);
  });

  test("sign-in link: a bad address is refused, a good one is asked for", async ({ page, account }) => {
    await page.goto("/parent");
    const email = page.getByLabel("Keep progress on every device");
    await email.fill("mina@nowhere");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByRole("alert")).toContainText("doesn't look right");
    expect(account.linkEmails).toEqual([]);
    await email.fill("parent@example.test");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
    expect(account.linkEmails).toEqual(["parent@example.test"]);
  });

  test("the emailed code signs in on this device, even if the app was closed while the parent read the email", async ({ page, account }, info) => {
    const errors = watchErrors(page);
    await page.goto("/parent");
    await addChild(page, "Juno");
    await page.getByLabel("Keep progress on every device").fill("parent@example.test");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByText("Check your email at parent@example.test")).toBeVisible();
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
    await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible();
    expect(errors.filter((e) => !e.includes("400"))).toEqual([]);
  });

  test("waiting for the code: a new email can be asked for", async ({ page, account }) => {
    await page.goto("/parent");
    await page.getByLabel("Keep progress on every device").fill("typo@example.test");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await page.getByRole("button", { name: "Send a new email" }).click();
    await page.getByLabel("Keep progress on every device").fill("parent@example.test");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(page.getByText("Check your email at parent@example.test")).toBeVisible();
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
    await expect(page2.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible();
    await other.close();
    expect(errors).toEqual([]);
  });

  test("delete a child's data: asks first, Keep it keeps it, Delete removes it from this device", async ({ page }) => {
    await page.goto("/parent");
    await addChild(page, "Theo", "Bibo");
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
    await addChild(page, "Ada", "Pip");
    await page.getByRole("button", { name: "Add a child" }).click();
    await expect(page.getByRole("heading", { name: "Add another child" })).toBeVisible();
    await addChild(page, "Noor", "Lumi");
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
  test("signing in sends this device's child to the account; the header shows who is signed in", async ({ page, context, account }, info) => {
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
    await addChild(page, "Ravi", "Bibo");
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
    await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Sami", level: 1 })).toHaveCount(0);
    await snap(page, info, "57-parent-after-delete");
  });

  test("delete every child's data while offline: shown as pending, wiped in the account when back online", async ({ page, context, account }) => {
    const parent = await account.signIn(context);
    await page.goto("/parent");
    await addChild(page, "Ivo");
    await synced(page);
    await expect.poll(() => account.family(parent.id).children.length).toBe(1);
    await goOffline(page, account);
    await page.getByRole("button", { name: "Delete every child's data, keep the account" }).click();
    await page.getByRole("button", { name: "Delete every child's data", exact: true }).click();
    await expect(page.getByText("already gone from this device")).toBeVisible();
    expect(account.family(parent.id).children.length).toBe(1);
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

test("round 2 recheck: every skill has plain words, a name's tails aren't cut, the Privacy link is 48px", async ({ page }) => {
  await page.goto("/parent");
  await addChild(page, "Peggy", "Lumi");
  const all: string[] = await page.evaluate(async () => (await import(/* @vite-ignore */ "/src/session/engine.ts")).ALL_SKILLS);
  // What the page would show if a skill had no words: its id with dashes as spaces, capitalised.
  const fallback = new Set(all.map((id) => { const p = id.replace(/[-_]+/g, " ").trim(); return p.charAt(0).toUpperCase() + p.slice(1); }));
  const knows = page.getByRole("region", { name: "What Peggy knows" });
  await expect(knows).toBeVisible();
  // Skills not started yet sit in closed "Not started yet: N skills" sections: open them all, as a parent would.
  const summaries = knows.locator("summary");
  for (let i = 0; i < (await summaries.count()); i++) await summaries.nth(i).click();
  const issues = (await audit(page, { root: "section[aria-labelledby=knows]" })).filter((i) => i.kind !== "page-overflow-y");
  expect(issues, "layout problems in the skill list").toEqual([]);
  const rows = await knows.getByRole("listitem").evaluateAll((lis) => lis.map((li) => li.querySelector("p")?.textContent?.trim() ?? ""));
  expect(rows.length, "one row per skill").toBe(all.length);
  expect(rows.filter((r) => fallback.has(r)), "skills shown by their code names").toEqual([]);

  const h1 = await page.getByRole("heading", { name: "Peggy", level: 1 }).evaluate((h) => ({ need: h.scrollHeight, have: h.clientHeight }));
  expect(h1.need, `name heading needs ${h1.need}px, has ${h1.have}px`).toBeLessThanOrEqual(h1.have + 1);

  const privacy = await page.getByRole("link", { name: "Privacy" }).last().boundingBox();
  expect(privacy!.height, "Privacy link height").toBeGreaterThanOrEqual(47.5);
});
