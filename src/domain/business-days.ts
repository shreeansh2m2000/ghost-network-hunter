// US federal holidays (5 U.S.C. § 6103), with observed-date rules: a Saturday holiday is observed Friday, a Sunday one Monday.
// All dates are ISO "YYYY-MM-DD" strings handled in UTC, so no time zone can shift a day.

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const dow = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

function nthWeekday(y: number, m: number, weekday: number, n: number): string {
  const first = dow(y, m, 1);
  const day = 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  return iso(y, m, day);
}

function lastWeekday(y: number, m: number, weekday: number): string {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const d = last - ((dow(y, m, last) - weekday + 7) % 7);
  return iso(y, m, d);
}

function observed(y: number, m: number, d: number): string {
  const w = dow(y, m, d);
  const t = Date.UTC(y, m - 1, d) + (w === 6 ? -1 : w === 0 ? 1 : 0) * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** The 11 observed federal holidays for a year. New Year's Day can be observed on Dec 31 of the previous year. */
export function federalHolidays(year: number): string[] {
  return [
    observed(year, 1, 1),
    nthWeekday(year, 1, 1, 3), // Martin Luther King Jr. Day
    nthWeekday(year, 2, 1, 3), // Washington's Birthday
    lastWeekday(year, 5, 1), // Memorial Day
    observed(year, 6, 19), // Juneteenth
    observed(year, 7, 4),
    nthWeekday(year, 9, 1, 1), // Labor Day
    nthWeekday(year, 10, 1, 2), // Columbus Day
    observed(year, 11, 11), // Veterans Day
    nthWeekday(year, 11, 4, 4), // Thanksgiving
    observed(year, 12, 25),
  ];
}

const holidayCache = new Map<number, Set<string>>();
function holidaySet(year: number): Set<string> {
  let s = holidayCache.get(year);
  if (!s) {
    // Include next year's list, so a Dec 31 observed New Year's Day is caught.
    s = new Set([...federalHolidays(year), ...federalHolidays(year + 1)]);
    holidayCache.set(year, s);
  }
  return s;
}

export function isValidIsoDate(d: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = Date.parse(`${d}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === d;
}

export function isBusinessDay(d: string): boolean {
  const t = Date.parse(`${d}T00:00:00Z`);
  const w = new Date(t).getUTCDay();
  if (w === 0 || w === 6) return false;
  return !holidaySet(Number(d.slice(0, 4))).has(d);
}

/** The first business day strictly after `d`. */
export function nextBusinessDay(d: string): string {
  let t = Date.parse(`${d}T00:00:00Z`);
  for (let i = 0; i < 14; i++) {
    t += 86_400_000;
    const next = new Date(t).toISOString().slice(0, 10);
    if (isBusinessDay(next)) return next;
  }
  throw new Error("unreachable: no business day within 14 days");
}

export function formatLongDate(d: string): string {
  const t = Date.parse(`${d}T00:00:00Z`);
  return new Date(t).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" });
}
