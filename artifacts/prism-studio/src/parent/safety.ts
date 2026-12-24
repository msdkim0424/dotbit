// Words for the account settings: is it safe to remove the family from this device, and what a deletion takes with it.
// No screen code, so it can be tested.

export type SyncLight = "idle" | "syncing" | "offline" | "error";

export interface UnsentInput {
  sync: SyncLight;
  /** When the last sync finished cleanly; 0 if it hasn't on this page yet. */
  lastSynced: number;
  /** From the device save. */
  deletedIds: string[];
  wipePending: boolean;
  accountDeletePending?: boolean;
  children: { synced?: boolean }[];
}

/**
 * Why the family can't be removed from this device yet, or null when everything is in the account.
 * The account API refuses anyway in that case; this lets the screen say why before anyone presses.
 */
export function unsentReason(s: UnsentInput): string | null {
  if (s.sync === "syncing") return "Still syncing. This is ready once it finishes.";
  if (s.sync === "offline") return "You're offline, so some of it is only on this device for now.";
  if (s.sync === "error") return "The last sync didn't finish, so some of it is only on this device for now.";
  if (s.lastSynced === 0) return "Waiting for the first sync on this page.";
  if (s.accountDeletePending) return "Your account is still being deleted.";
  if (s.wipePending || s.deletedIds.length > 0) return "A deletion hasn't reached your account yet.";
  if (s.children.some((c) => !c.synced)) return "A child added here hasn't reached your account yet.";
  return null;
}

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
