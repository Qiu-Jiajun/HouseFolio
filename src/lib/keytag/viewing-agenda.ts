import { dayOffset, parseLocalDateTime } from "@/lib/format";
import { VIEWING_ONSITE_WINDOW_MIN } from "./viewing-window";

export type AgendaBucket = "overdue" | "today" | "tomorrow" | "thisWeek" | "later" | "unscheduled";
export const AGENDA_ORDER: AgendaBucket[] = ["overdue", "today", "tomorrow", "thisWeek", "later", "unscheduled"];

const GRACE_MS = VIEWING_ONSITE_WINDOW_MIN * 60_000; // A15: same window as the Now card

/** Call only with rows that are NOT viewed (isListingViewed) and NOT rejected. */
export function groupViewingAgenda<T extends { plannedViewingAt?: string }>(rows: T[], now: Date) {
  const buckets = new Map<AgendaBucket, T[]>(AGENDA_ORDER.map((b) => [b, []]));
  const daysToSunday = 6 - ((now.getDay() + 6) % 7); // Monday-first week
  for (const row of rows) {
    const planned = parseLocalDateTime(row.plannedViewingAt);
    let bucket: AgendaBucket;
    if (!planned) bucket = "unscheduled";
    else if (planned.getTime() <= now.getTime() - GRACE_MS) bucket = "overdue";
    else {
      const d = dayOffset(planned, now);
      bucket = d <= 0 ? "today" : d === 1 ? "tomorrow" : d <= daysToSunday ? "thisWeek" : "later";
    }
    buckets.get(bucket)!.push(row);
  }
  const time = (row: T) => parseLocalDateTime(row.plannedViewingAt)?.getTime() ?? 0;
  for (const [bucket, list] of buckets) if (bucket !== "unscheduled") list.sort((a, b) => time(a) - time(b));
  return AGENDA_ORDER.map((bucket) => ({ bucket, rows: buckets.get(bucket)! })).filter((g) => g.rows.length > 0);
}
