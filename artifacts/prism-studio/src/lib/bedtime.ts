// "Remind me every night": an event in the grown-up's own calendar. We never send anything, and don't know if it is there.
import type { HabitOf } from "../landing/friends";

const KEY = "dotbit:bedtime:v1";
/** Half past seven, in minutes: when nobody has played yet. */
export const USUAL = 19 * 60 + 30;
const DAY = 24 * 60;

/** When the ten minutes that just ended began, to the quarter of an hour. */
export const beganAt = (ended: Date) => ((Math.round((ended.getHours() * 60 + ended.getMinutes() - 10) / 15) * 15) % DAY + DAY) % DAY;

/** "7:30 PM", the way it is written here. A page drawn while building says where: nobody knows yet who will read it. */
export const clock = (minutes: number, where?: string) => new Date(2027, 0, 1, 0, minutes).toLocaleTimeString(where, { hour: "numeric", minute: "2-digit" });

const two = (n: number) => String(n).padStart(2, "0");
const written = (d: Date) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`;

/**
 * The way to add it. The first one is the next time it is that late. Every night, or with the name of a friend the three
 * nights that Nora looks for what that one does (session/lookout.ts).
 */
export function reminderLink(minutes: number, { now = new Date(), agent = navigator.userAgent, of }: { now?: Date; agent?: string; of?: HabitOf } = {}): string {
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, minutes);
  if (first <= now) first.setDate(first.getDate() + 1);
  const at = `${two(Math.floor(minutes / 60))}${two(minutes % 60)}`;
  if (!/Android/.test(agent)) return `${import.meta.env.BASE_URL}api/bedtime.ics?${new URLSearchParams({ from: written(first), at, ...(of && { for: of }) })}`;
  // An Android phone would only save the file, and Google Calendar is on nearly all of them.
  const last = new Date(first.getTime() + 600_000);
  const time = (d: Date) => `${written(d)}T${two(d.getHours())}${two(d.getMinutes())}00`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE", text: "Ten minutes with Nora", dates: `${time(first)}/${time(last)}`, recur: `RRULE:FREQ=DAILY${of ? ";COUNT=3" : ""}`, details: `https://kids.fivestudy.com/play${of ? `#${of}` : ""}`,
  })}`;
}

/** The time they asked for on this device, or null. */
export function reminded(): number | null {
  try {
    const at = localStorage.getItem(KEY);
    return at === null ? null : Number(at);
  } catch {
    return null;
  }
}
export function setReminded(minutes: number) {
  try {
    localStorage.setItem(KEY, String(minutes));
  } catch {
    // Private browsing: it is offered again.
  }
}
