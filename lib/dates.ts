export const APP_TIME_ZONE = "Asia/Kolkata";

export type AppDateRange =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month";

function parts(date: Date) {
  const values = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    values.find((part) => part.type === type)?.value ?? "";

  return {
    year: Number(value("year")),
    month: Number(value("month")),
    day: Number(value("day")),
  };
}

export function appDateKey(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const { year, month, day } = parts(d);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function shiftDateKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = new Date(`${key}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === key;
}

function dayOfWeek(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function appDayBoundary(key: string, end = false): string {
  // India has no daylight-saving changes, so the explicit offset is stable.
  const time = end ? "23:59:59.999" : "00:00:00.000";
  return new Date(`${key}T${time}+05:30`).toISOString();
}

export function appDateRange(
  range: AppDateRange,
  now: Date = new Date(),
): { from: string; to: string } {
  const today = appDateKey(now);
  let fromKey = today;
  let toKey = today;

  if (range === "yesterday") {
    fromKey = shiftDateKey(today, -1);
    toKey = fromKey;
  } else if (range === "this_week") {
    const mondayOffset = (dayOfWeek(today) + 6) % 7;
    fromKey = shiftDateKey(today, -mondayOffset);
  } else if (range === "last_week") {
    const mondayOffset = (dayOfWeek(today) + 6) % 7;
    toKey = shiftDateKey(today, -mondayOffset - 1);
    fromKey = shiftDateKey(toKey, -6);
  } else if (range === "this_month") {
    fromKey = `${today.slice(0, 7)}-01`;
  } else if (range === "last_month") {
    const [year, month] = today.split("-").map(Number);
    const lastDay = new Date(Date.UTC(year, month - 1, 0));
    toKey = lastDay.toISOString().slice(0, 10);
    fromKey = `${toKey.slice(0, 7)}-01`;
  }

  return {
    from: appDayBoundary(fromKey),
    to: appDayBoundary(toKey, true),
  };
}

export function occurredAtFromDateKey(
  key: string | null | undefined,
  now: Date = new Date(),
): string {
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return now.toISOString();
  const parsed = new Date(`${key}T12:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return now.toISOString();
  return key === appDateKey(now) ? now.toISOString() : parsed.toISOString();
}

export function formatAppDate(
  date: Date | string,
  options: Intl.DateTimeFormatOptions,
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    ...options,
    timeZone: APP_TIME_ZONE,
  }).format(d);
}
