// Everything is shown and counted in Indian time, wherever the server runs.
// Timestamps are stored in UTC; a date picked in a form is stored as that day at
// 00:00 UTC, which is the same day in India. No Intl here: browsers and Node word
// dates slightly differently, which breaks hydration.
const OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));

type DateLike = Date | string | number;
const pad = (n: number) => String(n).padStart(2, "0");
const india = (value: DateLike) => new Date(new Date(value).getTime() + OFFSET_MS);

/** "2026-12-30", as used by date inputs. */
export function dayKey(value: DateLike = Date.now()): string {
  const d = india(value);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function currentMonth() {
  const d = india(Date.now());
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export const isDayKey = (value?: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** What a date input's value is stored as. */
export const fromDayKey = (day: string) => new Date(`${day}T00:00:00Z`);

/** First instant of a day in India, and of the day after it. */
export const startOfDay = (day: string) => new Date(fromDayKey(day).getTime() - OFFSET_MS);
export const endOfDay = (day: string) => new Date(startOfDay(day).getTime() + DAY_MS);

/** Start of a month (1-12) in India. Months past either end roll over. */
export const startOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month - 1, 1) - OFFSET_MS);
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Moves a month by some number of months. */
export function shiftMonth(year: number, month: number, by: number) {
  const index = year * 12 + (month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function formatDate(value: DateLike): string {
  const d = india(value);
  return `${pad(d.getUTCDate())} ${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatTime(value: DateLike): string {
  const d = india(value);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${pad(d.getUTCMinutes())} ${h < 12 ? "AM" : "PM"}`;
}

/** "Today, 9:49 PM", "Yesterday, 9:49 PM" or "28 Dec, 9:49 PM". */
export function formatWhen(value: DateLike): string {
  const day = dayKey(value);
  const label = day === dayKey() ? "Today" : day === dayKey(Date.now() - DAY_MS) ? "Yesterday" : formatDate(value).slice(0, 6);
  return `${label}, ${formatTime(value)}`;
}
