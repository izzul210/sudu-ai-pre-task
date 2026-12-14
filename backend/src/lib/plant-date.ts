/** Returns today's date at the plant as YYYY-MM-DD. */
export type Today = () => string;

/**
 * A due date is a calendar day at the plant, not an instant, so "today" depends on the plant's time
 * zone and not on where the server runs. It is passed around as a function so tests can fix the date.
 */
export function createToday(timeZone: string): Today {
  // The en-CA locale formats dates as YYYY-MM-DD, which also compares correctly as plain text.
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return () => format.format(new Date());
}
