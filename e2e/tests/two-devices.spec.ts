// A whole night across two devices that share one (stubbed) account: the family iPad and a parent's phone.
import type { Page } from "@playwright/test";
import { backToReady, byeHold, DEVICE_KEY, fakeSpeech, playButton, playSession, stopSession, watchErrors } from "./helpers";
import { expect, test } from "./fixtures";

const active = (page: Page) =>
  page.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k) ?? "null");
    return d?.children.find((c: { id: string }) => c.id === d.activeId) ?? null;
  }, DEVICE_KEY);

test("one night on the iPad, seen and continued on the phone, and back again", async ({ page, context, account, newDevice }, info) => {
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  await fakeSpeech(page);
  const parent = await account.signIn(context);

  // --- The iPad: the parent adds Mina, Mina plays tonight's ten minutes.
  await page.goto("/parent");
  await page.getByLabel("Child's first name").fill("Mina");
  await page.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByRole("heading", { name: "Mina", level: 1 })).toBeVisible();
  await expect.poll(() => account.family(parent.id).children.map((c) => c.name)).toEqual(["Mina"]);
  await page.getByRole("link", { name: /Start tonight's session/ }).click();
  await playButton(page).click();
  await playSession(page, () => "right");
  await expect(byeHold(page)).toBeVisible();
  await page.getByRole("button", { name: "Green" }).click();
  await expect(page.getByRole("heading", { name: /^Good night, Mina!/ })).toBeVisible();
  const ipadMina = await active(page);
  await expect
    .poll(() => account.family(parent.id).nights.length, { timeout: 20_000, message: "tonight's night never reached the account from /play" })
    .toBe(1);
  await expect.poll(() => account.family(parent.id).nights[0].bead, { timeout: 20_000, message: "the bead Mina picked never reached the account" }).toBe(3);
  await expect.poll(() => account.family(parent.id).notes.length, { timeout: 20_000 }).toBe(1);
  await expect.poll(() => Object.keys(account.family(parent.id).progress[0]?.progress ?? {}).sort(), { timeout: 20_000 })
    .toEqual(Object.keys(ipadMina.progress).sort());

  // --- The phone: same parent signs in, sees tonight, and Mina plays a little more there.
  const phone = await newDevice();
  await phone.page.setViewportSize({ width: 390, height: 844 });
  await fakeSpeech(phone.page);
  const phoneErrors = watchErrors(phone.page);
  await account.signIn(phone.context);
  await phone.page.goto("/parent");
  await expect(phone.page.getByRole("heading", { name: "Mina", level: 1 })).toBeVisible({ timeout: 15_000 });
  await expect(phone.page.getByText("1 of the last 7 nights")).toBeVisible();
  const headline = account.family(parent.id).notes[0].headline as string;
  await expect(phone.page.getByText(headline).first()).toBeVisible();
  const phoneMina = await active(phone.page);
  expect(phoneMina.progress, "the phone got different progress than the iPad saved").toEqual(ipadMina.progress);
  expect(phoneMina.wool, "Nora has another bead on the phone").toEqual(ipadMina.wool);

  await phone.page.getByRole("link", { name: /Play again tonight/ }).click();
  await expect(phone.page.getByRole("heading", { name: "Hi Mina!" })).toBeVisible();
  await playButton(phone.page).click();
  await playSession(phone.page, () => "right", { stopAtTurn: 3 });
  await stopSession(phone.page);
  await backToReady(phone.page);
  await expect.poll(() => account.family(parent.id).notes.length, { timeout: 20_000, message: "the phone's note never reached the account" }).toBe(2);
  // Still one night: both sessions were today.
  expect(account.family(parent.id).nights.length).toBe(1);

  // --- A rename on the phone shows up on the iPad.
  await phone.page.goto("/parent");
  await phone.page.getByRole("button", { name: "Change Mina's name or buddy" }).click();
  await phone.page.getByLabel("Child's first name").fill("Mina Jo");
  await phone.page.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => account.family(parent.id).children.map((c) => c.name), { timeout: 20_000 }).toEqual(["Mina Jo"]);

  // --- Back on the iPad: the parent page (opened fresh) has the phone's note and the new name.
  await page.goto("/parent");
  await expect(page.getByRole("heading", { name: "Mina Jo", level: 1 })).toBeVisible({ timeout: 15_000 });
  const ipadNow = await active(page);
  expect(ipadNow.notes.length, "the iPad never got the phone's note").toBe(2);
  info.annotations.push({ type: "notes", description: ipadNow.notes.map((n: { headline: string }) => n.headline).join(" | ") });

  // The iPad's /play, opened again, greets the renamed child and carries the progress from both devices.
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: "Good night, Mina Jo!" })).toBeVisible();
  const merged = account.family(parent.id).progress[0].progress;
  expect(Object.keys((await active(page)).progress).sort()).toEqual(Object.keys(merged).sort());

  expect(errors).toEqual([]);
  expect(phoneErrors).toEqual([]);
});

test("two devices change the same child while one is offline: the account ends up with both changes", async ({ page, context, account, newDevice }) => {
  test.setTimeout(180_000);
  await fakeSpeech(page);
  const parent = await account.signIn(context);
  await page.goto("/parent");
  await page.getByLabel("Child's first name").fill("Kofi");
  await page.getByRole("button", { name: "Add child" }).click();
  await expect.poll(() => account.family(parent.id).children.length).toBe(1);

  const phone = await newDevice();
  await fakeSpeech(phone.page);
  await account.signIn(phone.context);
  await phone.page.goto("/parent");
  await expect(phone.page.getByRole("heading", { name: "Kofi", level: 1 })).toBeVisible({ timeout: 15_000 });

  // Kofi starts playing on the phone, and its network drops partway (the dev server can't serve /play's code
  // offline, so the page is opened first; the production build's offline start is covered in offline.spec.ts).
  await phone.page.goto("/play");
  await playButton(phone.page).click();
  await playSession(phone.page, () => "right", { stopAtTurn: 2 });
  await account.setOffline(phone.context, true);
  await playSession(phone.page, () => "right", { stopAtTurn: 5 });
  await stopSession(phone.page);
  await backToReady(phone.page);

  // Meanwhile the iPad (online) renames him.
  await page.getByRole("button", { name: "Change Kofi's name or buddy" }).click();
  await page.getByLabel("Child's first name").fill("Kofi A");
  await page.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => account.family(parent.id).children.map((c) => c.name), { timeout: 20_000 }).toEqual(["Kofi A"]);
  expect(account.family(parent.id).notes.length, "the offline phone's note reached the account while offline?").toBe(0);

  // The phone comes back online and is opened again: its night and note go up, the rename comes down.
  await account.setOffline(phone.context, false);
  await phone.page.goto("/parent");
  await expect(phone.page.getByRole("heading", { name: "Kofi A", level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => account.family(parent.id).notes.length, { timeout: 20_000, message: "the offline night's note never reached the account" }).toBe(1);
  expect(account.family(parent.id).nights.length).toBe(1);
  expect(Object.keys(account.family(parent.id).progress[0]?.progress ?? {}).length).toBeGreaterThan(0);
});
