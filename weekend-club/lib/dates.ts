// Everything here works on "YYYY-MM-DD" strings. Date objects are only used in
// UTC as an arithmetic helper, so no time zone can shift a day.
const parse = (d: string) => new Date(`${d}T00:00:00Z`);
const format = (d: Date) => d.toISOString().slice(0, 10);

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const d = parse(value);
  return !Number.isNaN(d.getTime()) && format(d) === value;
}

// Friday, Saturday or Sunday.
export function isWeekend(date: string) {
  const day = parse(date).getUTCDay();
  return day === 5 || day === 6 || day === 0;
}

export function addDays(date: string, days: number) {
  const d = parse(date);
  d.setUTCDate(d.getUTCDate() + days);
  return format(d);
}

// The phone's own idea of today.
export function localToday() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

export function addMonths(month: string, count: number) {
  const [y, m] = month.split("-").map(Number);
  return format(new Date(Date.UTC(y, m - 1 + count, 1))).slice(0, 7);
}

// Dates of a month ("YYYY-MM") padded with nulls so index 0 is a Monday,
// which keeps Fri, Sat and Sun side by side at the end of each row.
export function monthCells(month: string): (string | null)[] {
  const first = parse(`${month}-01`);
  const pad = (first.getUTCDay() + 6) % 7;
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(pad).fill(null);
  for (let i = 1; i <= count; i++) cells.push(`${month}-${String(i).padStart(2, "0")}`);
  return cells;
}

const say = (date: string, options: Intl.DateTimeFormatOptions) =>
  parse(date).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

export const monthName = (month: string) => say(`${month}-01`, { month: "long" });
export const longDate = (date: string) => say(date, { weekday: "long", month: "long", day: "numeric" });
export const shortDate = (date: string) => say(date, { weekday: "short", month: "short", day: "numeric" });

export function clock(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}
