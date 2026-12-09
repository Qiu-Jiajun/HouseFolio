export const DEFAULT_COMMUTE_DEPARTURE_TIME = "08:00";
export const DEPARTURE_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidDepartureTime(value: unknown): value is string {
  return typeof value === "string" && DEPARTURE_TIME_PATTERN.test(value);
}

const shanghaiCalendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});

export function getNextWeekdayShanghaiDate(now = new Date()): string {
  // Do calendar arithmetic at UTC midnight after selecting the Shanghai date.
  const parts = Object.fromEntries(shanghaiCalendar.formatToParts(now).map(part => [part.type, part.value]));
  const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  do {
    date.setUTCDate(date.getUTCDate() + 1);
  } while (date.getUTCDay() === 0 || date.getUTCDay() === 6);
  return date.toISOString().slice(0, 10);
}
