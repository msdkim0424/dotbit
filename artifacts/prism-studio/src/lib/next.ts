// What a grown-up is offered under tonight's note: one thing a night, while a habit is new, and then nearly nothing.
import { FULL } from "../beads/wool.ts";

export type Next = "tell" | "remind" | "save" | "install" | "picture" | "chart" | "card" | "color";

/** The first few beads, a week, two, and a whole coat, are worth showing to someone. */
const SHOW = [3, 7, 14, 25, 50, 75, 100];

/** New Year, and the days when the year of the sheep begins: February 6, and in Korea the 7th. */
const CARD = ["2027-01-01", "2027-01-02", "2027-02-05", "2027-02-06", "2027-02-07"];

/** `date` is today where they are, like 2027-01-01. `found`: tonight the note says that the child does what a parent thought. */
export function nextStep(nights: number, can: Record<"remind" | "save" | "install", boolean>, date = "", found = false): Next | null {
  // Who do you tell? Somebody else who has one.
  if (found) return "tell";
  if (SHOW.includes(nights)) return "picture";
  // After the first night a time for the next one matters more.
  if (nights > 1 && CARD.includes(date)) return "card";
  // The fridge can remind a child too. A new coat needs a new sheet of paper.
  if (nights === 5 || (nights > FULL && nights % FULL === 1)) return "chart";
  // Beads that are only on this device can get lost with it, and the more there are, the worse that is.
  if (can.save && nights > 6 && nights % 10 === 0) return "save";
  // A Friday: something for the table on Saturday morning.
  const quiet = new Date(`${date}T12:00`).getDay() === 5 ? "color" : null;
  if (nights > 6) return quiet;
  // First a time for it. Then the beads are kept safe, and Nora gets a place of her own.
  const order = nights < 3 ? (["remind", "save", "install"] as const) : (["save", "install", "remind"] as const);
  return order.find((what) => can[what]) ?? quiet;
}
