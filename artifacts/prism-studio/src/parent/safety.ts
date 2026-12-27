// Words for the account settings: what a deletion takes with it, and what is still waiting to happen.
// No screen code, so it can be tested.

/** "Mina", "Mina and Theo", "Mina, Theo and Ada". */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The notice for families of other parents that this device is holding. */
export function parkedNotice(families: { children: { name: string }[] }[]): string | null {
  const names = families.flatMap((f) => f.children.map((c) => c.name)).filter(Boolean);
  if (families.length === 0) return null;
  const who = names.length ? listNames(names) : "Another family's progress";
  const verb = names.length === 1 || !names.length ? "is" : "are";
  const parent = families.length === 1 ? "that parent signs" : "those parents sign";
  return `${who} ${verb} from another parent's account. ${names.length === 1 ? "It's" : "They're"} kept safe on this device until ${parent} in here again, and then sent to their account.`;
}

/** What "Delete my account" takes with it, in one sentence. */
export function accountDeletionWords(email: string | undefined, childNames: string[]): string {
  const who = email ? `your account (${email})` : "your account";
  const kids = childNames.length
    ? `${listNames(childNames)}, ${childNames.length === 1 ? "their" : "all their"} progress and every nightly note`
    : "everything saved in it";
  return `This deletes ${who} and your sign-in, and ${kids}, from your account and from this device. You'll be signed out. This can't be undone.`;
}

/** Why the page is empty, or why they're still signed in: a deletion waiting to reach the account. */
export function pendingNotice(p: { family: boolean; account: boolean }): string | null {
  if (p.account) {
    return "Your account will be deleted as soon as this device is back online. Everything is already gone from this device, and you'll be signed out once it's done.";
  }
  if (p.family) {
    return "Your children's data is already gone from this device. It will be deleted from your account as soon as this device is back online.";
  }
  return null;
}
