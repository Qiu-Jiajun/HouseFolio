import { handoverCopy as c } from "@/content/zh-cn";

export function validLeaseDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function iso(date: Date) { return date.toISOString().slice(0, 10); }

function onDay(date: string, months: number, day: number) {
  if (!validLeaseDate(date)) throw new Error(c.dateError);
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months + 1, 0);
  result.setUTCDate(Math.min(day, result.getUTCDate()));
  return iso(result);
}

export function subtractDaysFromDate(dateStr: string, days: number): string {
  if (!validLeaseDate(dateStr) || !Number.isInteger(days)) throw new Error(c.dateError);
  const date = new Date(dateStr);
  date.setUTCDate(date.getUTCDate() - days);
  return iso(date);
}

export function computeLeaseEndDate(leaseStartDate: string, leaseMonths: number): string {
  if (!Number.isInteger(leaseMonths) || leaseMonths < 1 || leaseMonths > 60) throw new Error(c.dateError);
  const next = onDay(leaseStartDate, leaseMonths, Number(leaseStartDate.slice(-2)));
  return subtractDaysFromDate(next, 1);
}

function escapeText(text: string) {
  return text.replace(/([\\,;])/g, "\\$1").replace(/\r\n?|\n/g, "\\n");
}

// The continuation space counts towards the 75-octet physical line limit.
function fold(line: string) {
  const encoder = new TextEncoder();
  let width = 0, result = "";
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (width + length > 75) { result += "\r\n "; width = 1; }
    result += char;
    width += length;
  }
  return result;
}

type CalendarInput = {
  listingId: string; listingTitle: string; tagLabel?: string; addressHint?: string;
  leaseStartDate: string; leaseMonths: number; noticeDaysBeforeEnd?: number; rentDueDay?: number; depositYuan?: number;
};

export function buildLeaseCalendarIcs(input: CalendarInput, now = new Date()): string {
  const { leaseStartDate: start, leaseMonths, noticeDaysBeforeEnd: days = 30, rentDueDay, depositYuan } = input;
  const end = computeLeaseEndDate(start, leaseMonths);
  if (!Number.isInteger(days) || days < 1 || days > 90) throw new Error(c.invalid);
  const title = (input.tagLabel ? "#" + input.tagLabel + " " : "") + input.listingTitle;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HouseFolio//Lease Calendar//ZH", "CALSCALE:GREGORIAN"];
  function event(kind: string, date: string, label: string, description: string, recurrence?: string) {
    const summary = escapeText(label + " · " + title);
    lines.push("BEGIN:VEVENT", "UID:" + encodeURIComponent(input.listingId) + "-" + start + "-" + kind + "@housefolio",
      "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + date.replaceAll("-", ""), "DURATION:P1D",
      "SUMMARY:" + summary, "DESCRIPTION:" + escapeText(description));
    if (input.addressHint) lines.push("LOCATION:" + escapeText(input.addressHint));
    if (recurrence) lines.push(recurrence);
    lines.push("BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:" + summary, "END:VALARM", "END:VEVENT");
  }
  event("move-in", start, c.moveIn, c.moveInNote);
  event("notice", subtractDaysFromDate(end, days), c.notice, c.noticeNote(days));
  event("end", end, c.expire, c.expireNote + (depositYuan === undefined ? "" : c.depositNote(depositYuan)));
  if (rentDueDay !== undefined) {
    if (!Number.isInteger(rentDueDay) || rentDueDay < 1 || rentDueDay > 31) throw new Error(c.invalid);
    const first = onDay(start, 0, rentDueDay);
    const due = first < start ? onDay(start, 1, rentDueDay) : first;
    // Take the earlier of the contractual day and the month's last day.
    event("rent", due, c.rent, c.rentNote, "RRULE:FREQ=MONTHLY;COUNT=" + leaseMonths + ";BYMONTHDAY=" + rentDueDay + ",-1;BYSETPOS=1");
  }
  return lines.concat("END:VCALENDAR").map(fold).join("\r\n") + "\r\n";
}
