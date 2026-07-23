/**
 * FragPK is Pakistan-only, so every displayed date/time is rendered in
 * Pakistan Standard Time (Asia/Karachi, UTC+5, no DST) regardless of the
 * server's or the visitor's own locale/timezone — avoids a moderator in a
 * different timezone misreading a match start time.
 */
const PKT_TIME_ZONE = "Asia/Karachi";

function toDate(value: Date | string): Date {
  return typeof value === "string" ? new Date(value) : value;
}

export function formatDateTime(value: Date | string): string {
  const formatted = new Intl.DateTimeFormat("en-PK", {
    timeZone: PKT_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(toDate(value));
  return `${formatted} PKT`;
}

export function formatDate(value: Date | string): string {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: PKT_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(toDate(value));
}

export function formatTime(value: Date | string): string {
  const formatted = formatShortTime(value);
  return `${formatted} PKT`;
}

/** Time-only, no "PKT" suffix — for repeated inline timestamps (chat bubbles) where the label would just be noise. */
export function formatShortTime(value: Date | string): string {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: PKT_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(toDate(value));
}

/**
 * An `<input type="datetime-local">` value (e.g. "2026-07-24T18:00") has no
 * timezone of its own — `new Date(value)` would interpret it in the SERVER's
 * local timezone, which is wrong the moment this app runs somewhere that
 * isn't already set to Pakistan time (e.g. a UTC Docker container). Since PKT
 * is a fixed UTC+5 offset with no DST, treating the wall-clock fields as if
 * they were UTC and shifting back 5 hours gives the correct instant.
 */
export function parsePktDateTimeLocal(value: string): Date {
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = (timePart ?? "00:00").split(":").map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour - 5, minute));
}
