const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

/** "HH:MM" -> minutes since midnight. Invalid input sorts last. */
export function timeToMinutes(value: string): number {
  const match = TIME_RE.exec(value);
  if (!match) return Number.POSITIVE_INFINITY;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatTimeParts(value: string): { clock: string; period: string } {
  const match = TIME_RE.exec(value);
  if (!match) return { clock: '--:--', period: '' };
  const hour24 = Number(match[1]);
  const hour12 = hour24 % 12 || 12;
  return {
    clock: `${hour12}:${match[2]}`,
    period: hour24 < 12 ? 'AM' : 'PM',
  };
}

export function formatTime(value: string): string {
  const { clock, period } = formatTimeParts(value);
  return period ? `${clock} ${period}` : clock;
}

export function isValidISODate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses at midday so time zones can never move the calendar day. */
export function parseISODate(value: string): Date | null {
  if (!isValidISODate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export type DateParts = {
  weekday: string;
  weekdayShort: string;
  day: string;
  month: string;
  monthShort: string;
  monthIndex: number;
  year: string;
  /** "Saturday 19 December 2026" */
  long: string;
  /** "Sat 19 Dec 2026" */
  short: string;
  /** "19 Dec 2026" */
  medium: string;
  /** "2026-12-19" */
  iso: string;
};

export function formatDateParts(iso: string): DateParts | null {
  const date = parseISODate(iso);
  if (!date) return null;
  const weekday = WEEKDAYS[date.getDay()];
  const month = MONTHS[date.getMonth()];
  const day = String(date.getDate());
  const year = String(date.getFullYear());
  const short = {
    weekdayShort: weekday.slice(0, 3),
    monthShort: month.slice(0, 3),
  };
  return {
    weekday,
    ...short,
    day,
    month,
    monthIndex: date.getMonth(),
    year,
    long: `${weekday} ${day} ${month} ${year}`,
    short: `${short.weekdayShort} ${day} ${short.monthShort} ${year}`,
    medium: `${day} ${short.monthShort} ${year}`,
    iso,
  };
}

/** The next Saturday on or after `from`, as an ISO date. */
export function upcomingSaturday(from: Date = new Date()): string {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const daysAhead = (6 - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + daysAhead);
  return toISODate(date);
}

export function timeAgo(isoTimestamp: string, now: number = Date.now()): string {
  const then = Date.parse(isoTimestamp);
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const date = new Date(then);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
