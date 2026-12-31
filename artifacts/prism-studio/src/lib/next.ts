// What a grown-up is offered under tonight's note: one thing a night, while a habit is new, and then nearly nothing.
export type Next = "remind" | "save" | "install" | "picture";

/** The first few beads, a week, two, and a whole coat, are worth showing to someone. */
const SHOW = [3, 7, 14, 25, 50, 75, 100];

export function nextStep(nights: number, can: Record<"remind" | "save" | "install", boolean>): Next | null {
  if (SHOW.includes(nights)) return "picture";
  // Beads that are only on this device can get lost with it, and the more there are, the worse that is.
  if (nights > 6) return can.save && nights % 10 === 0 ? "save" : null;
  // First a time for it. Then the beads are kept safe, and Nora gets a place of her own.
  const order = nights < 3 ? (["remind", "save", "install"] as const) : (["save", "install", "remind"] as const);
  return order.find((what) => can[what]) ?? null;
}
