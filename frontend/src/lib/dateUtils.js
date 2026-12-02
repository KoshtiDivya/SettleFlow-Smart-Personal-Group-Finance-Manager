/**
 * Timezone-safe calendar date utilities for YYYY-MM-DD values.
 * Operates strictly in local calendar year/month/day to avoid UTC midnight drift.
 */

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Formats a local Date instance as 'YYYY-MM-DD' using local calendar fields.
 */
export function toLocalISODate(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return '';
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Returns today's calendar date in local timezone as 'YYYY-MM-DD'.
 */
export function getLocalTodayISO() {
  return toLocalISODate(new Date());
}

/**
 * Returns yesterday's calendar date in local timezone as 'YYYY-MM-DD'.
 */
export function getLocalYesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalISODate(d);
}

/**
 * Parses a 'YYYY-MM-DD' string or ISO timestamp into local calendar parts.
 * Returns null if invalid.
 */
export function parseISODate(value) {
  if (!value || typeof value !== 'string') return null;

  const datePart = value.trim().slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const localDate = new Date(year, month - 1, day);
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return { year, month, day, iso: `${year}-${pad2(month)}-${pad2(day)}`, date: localDate };
    }
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    year: parsed.getFullYear(),
    month: parsed.getMonth() + 1,
    day: parsed.getDate(),
    iso: toLocalISODate(parsed),
    date: new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()),
  };
}

/**
 * Formats a 'YYYY-MM-DD' value for friendly user display.
 */
export function formatCalendarDisplay(value, { includeRelative = true, compact = false } = {}) {
  const parsed = parseISODate(value);
  if (!parsed) return value || '';

  const formatted = parsed.date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(compact ? {} : { year: 'numeric' }),
  });

  if (!includeRelative) return formatted;

  const todayISO = getLocalTodayISO();
  if (parsed.iso === todayISO) return `Today · ${formatted}`;

  const yesterdayISO = getLocalYesterdayISO();
  if (parsed.iso === yesterdayISO) return `Yesterday · ${formatted}`;

  return formatted;
}

/**
 * Shifts a 'YYYY-MM-DD' string by deltaDays in local calendar arithmetic.
 */
export function addDaysToISO(isoStr, deltaDays) {
  const parsed = parseISODate(isoStr);
  if (!parsed) return '';
  const d = new Date(parsed.year, parsed.month - 1, parsed.day + deltaDays);
  return toLocalISODate(d);
}

/**
 * Checks if an ISO date falls within optional [min, max] bounds.
 */
export function isDateWithinBounds(isoStr, min, max) {
  if (!isoStr) return false;
  if (min && isoStr < min.slice(0, 10)) return false;
  if (max && isoStr > max.slice(0, 10)) return false;
  return true;
}

/**
 * Builds a 6-week (42-cell) calendar grid for the given 1-indexed month and year.
 */
export function buildMonthGrid(year, month) {
  const firstOfMonth = new Date(year, month - 1, 1);
  const startWeekday = firstOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
  const cells = [];

  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(year, month - 1, 1 - startWeekday + i);
    const cellYear = cellDate.getFullYear();
    const cellMonth = cellDate.getMonth() + 1;
    const cellDay = cellDate.getDate();

    cells.push({
      iso: `${cellYear}-${pad2(cellMonth)}-${pad2(cellDay)}`,
      year: cellYear,
      month: cellMonth,
      day: cellDay,
      isCurrentMonth: cellYear === year && cellMonth === month,
    });
  }

  return cells;
}
