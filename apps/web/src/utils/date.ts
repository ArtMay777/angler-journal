const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const VISIBLE_DATE_PATTERN = /^(\d{2})\.(\d{2})\.(\d{2})$/;

export function formatIsoToVisibleDate(isoDate: string): string {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}.${month}.${year.slice(-2)}`;
}

export function formatDateDigitsToVisible(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 6);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 6);

  if (digits.length <= 2) return day;
  if (digits.length <= 4) return `${day}.${month}`;
  return `${day}.${month}.${year}`;
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

export function visibleDateToIso(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 6) return value.trim();

  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const yy = Number(digits.slice(4, 6));
  const year = 2000 + yy;

  if (!isValidCalendarDate(year, month, day)) {
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isoDateToUtcDate(isoDate: string): Date | null {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  return new Date(Date.UTC(year, month - 1, day));
}

export function utcDateToVisible(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = String(date.getUTCFullYear()).slice(-2);
  return `${day}.${month}.${year}`;
}

export function getCalendarDays(year: number, monthIndex: number): Array<Date | null> {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = (firstDay.getUTCDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: Array<Date | null> = [];

  for (let i = 0; i < startWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(Date.UTC(year, monthIndex, day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function parseVisibleDateParts(value: string): { year: number; monthIndex: number } | null {
  const iso = visibleDateToIso(value);
  const parsed = isoDateToUtcDate(iso);
  if (parsed) return { year: parsed.getUTCFullYear(), monthIndex: parsed.getUTCMonth() };
  const visibleMatch = VISIBLE_DATE_PATTERN.exec(value.trim());
  if (!visibleMatch) return null;
  const yy = Number(visibleMatch[3]);
  return { year: 2000 + yy, monthIndex: Math.max(0, Math.min(11, Number(visibleMatch[2]) - 1)) };
}
