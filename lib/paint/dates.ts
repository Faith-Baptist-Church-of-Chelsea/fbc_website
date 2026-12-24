// Date helpers for the painting page. Everything is in Michigan time and
// a "week" runs Monday to Sunday. Dates travel as YYYY-MM-DD strings so
// Postgres DATE columns and <input type="date"> agree without timezone
// surprises.

const TZ = "America/Detroit";

/** Today's date in Michigan as YYYY-MM-DD. */
export function todayYmd(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: TZ });
}

export function isYmd(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Add days to a YYYY-MM-DD string. */
export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The Monday on or before the given date. */
export function mondayOf(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  const dow = d.getUTCDay(); // 0 Sunday
  return addDays(ymd, dow === 0 ? -6 : 1 - dow);
}

/**
 * A target week (Monday date) has ended once its Sunday is over, i.e. once
 * today is the following Monday or later.
 */
export function weekHasEnded(mondayYmd: string, today = todayYmd()): boolean {
  return today >= addDays(mondayYmd, 7);
}

const long = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const longYear = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** "Sat, Jan 16" — for sign-ups and group days. */
export function fmtDate(ymd: string, withYear = false): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  return (withYear ? longYear : long).format(d);
}

/** "Week of Mon, Jan 11, 2027". */
export function fmtWeek(mondayYmd: string): string {
  return `Week of ${fmtDate(mondayYmd, true)}`;
}

/** "18:30" → "6:30 PM". Anything unparseable is returned as typed. */
export function fmtTime(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m[2]} ${suffix}`;
}
