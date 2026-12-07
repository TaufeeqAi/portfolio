/**
 * Date labels for stored calendar dates ("2019-07-01"). Parsed by hand rather
 * than with `new Date()`, so rendering never depends on the server's time zone
 * or the current time (prerendering forbids reading the clock).
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(date: string): { year: string; month: number } | null {
  const match = /^(\d{4})-(\d{2})/.exec(date);
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year: match[1]!, month } : null;
}

/** "2019–2023", "2024–present", "2021", or "" when no dates are set. */
export function formatYearRange(start: string | null, end: string | null, current = false): string {
  const from = start ? parts(start)?.year : undefined;
  const to = current ? "present" : end ? parts(end)?.year : undefined;
  if (from && to) return from === to ? from : `${from}–${to}`;
  return from ?? to ?? "";
}

/** "Jul 2019 – Jun 2023", "Jan 2024 – present". */
export function formatMonthRange(
  start: string | null,
  end: string | null,
  current = false,
): string {
  const label = (date: string | null) => {
    const value = date ? parts(date) : null;
    return value ? `${MONTHS[value.month - 1]} ${value.year}` : "";
  };
  const from = label(start);
  const to = current ? "present" : label(end);
  if (from && to) return `${from} – ${to}`;
  return from || to;
}
