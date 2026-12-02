/** Parse "YYYY-MM-DDTHH:mm" (datetime-local) as LOCAL time. Returns null for empty/invalid. */
export function parseLocalDateTime(value: string | undefined | null): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Calendar-day difference (local), `date` minus `now`: 0 = same day, 1 = tomorrow, -1 = yesterday. */
export function dayOffset(date: Date, now: Date): number {
  const a = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}
