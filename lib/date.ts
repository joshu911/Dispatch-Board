/** Date/time helpers shared by every page. All dates are "YYYY-MM-DD" strings, times are "HH:mm". */

const pad = (n: number) => String(n).padStart(2, "0");

const atNoon = (iso: string) => new Date(`${iso}T12:00:00`);

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const localToday = () => toISODate(new Date());

export const addDays = (iso: string, amount: number) => {
  const d = atNoon(iso);
  d.setDate(d.getDate() + amount);
  return toISODate(d);
};

/** "Tuesday, December 8, 2026" */
export const fmtDate = (iso: string) =>
  atNoon(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

/** "TUESDAY" */
export const weekdayUpper = (iso: string) =>
  atNoon(iso).toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();

/** "Dec 08, 2026" */
export const fmtShortDate = (iso: string) =>
  atNoon(iso).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });

/** "Dec 7" */
export const fmtMonthDay = (iso: string) =>
  atNoon(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "Dec 13, 2026" */
export const fmtMonthDayYear = (iso: string) =>
  atNoon(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** "14:00" → "2:00 PM" */
export const timeLabel = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};

/** Monday of the week that contains `iso` ("YYYY-MM-DD"). */
export const weekStart = (iso: string) => addDays(iso, -((atNoon(iso).getDay() + 6) % 7));

/** Sunday of the week that contains `iso`. */
export const weekEnd = (iso: string) => addDays(weekStart(iso), 6);

/** ISO timestamp → "Dec 7, 2026 at 4:18 PM" (empty string when missing). */
export const fmtTimestamp = (isoTimestamp?: string) => {
  if (!isoTimestamp) return "";
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${day} at ${time}`;
};

/** Date → "2:05:09 PM" (for "updated at" labels). */
export const fmtClock = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });
