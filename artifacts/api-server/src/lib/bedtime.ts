// Ten minutes with Nora, as an event for a grown-up's own calendar: every night at the same time, wherever they are.
// Nothing about it is kept here, and it has nobody's name in it.
const PLAY = "https://kids.fivestudy.com/play";
const NAME = "Ten minutes with Nora";
/** Her friends. With one of them it is three nights, and Nora looks for what that one does (the app's session/lookout.ts). */
const FRIENDS = ["hank", "viv", "deb", "jeff"];

/**
 * The event, from a day like "20270102" on, at a time like "1930": every night, or three nights for one of the friends.
 * null when any of them isn't one.
 * The time has no zone, so a phone goes off at half past seven after a flight too.
 */
export function bedtime(from: string, at: string, friend?: string): string | null {
  const day = /^(20\d\d)(\d\d)(\d\d)$/.exec(from);
  const time = /^([01]\d|2[0-3])([0-5]\d)$/.exec(at);
  if (!day || !time || (friend !== undefined && !FRIENDS.includes(friend))) return null;
  const [year, month, date, hour, minute] = [...day.slice(1), ...time.slice(1)].map(Number);
  const start = new Date(Date.UTC(year, month - 1, date, hour, minute));
  if (start.getUTCMonth() !== month - 1) return null;
  const play = friend ? `${PLAY}#${friend}` : PLAY;
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d+Z/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FiveStudy//FiveStudy Kids//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // Always the same one, so a phone that has it already opens that one. Nobody gets two a night.
    "UID:ten-minutes@kids.fivestudy.com",
    `DTSTAMP:${from}T000000Z`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + 600_000))}`,
    `RRULE:FREQ=DAILY${friend ? ";COUNT=3" : ""}`,
    `SUMMARY:${NAME}`,
    `DESCRIPTION:${play}`,
    `URL:${play}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${NAME}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
