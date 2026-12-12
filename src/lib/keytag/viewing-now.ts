import { dayOffset, parseLocalDateTime } from "@/lib/format";
import { VIEWING_ARRIVE_EARLY_MIN, VIEWING_ONSITE_WINDOW_MIN, VIEWING_SOON_WINDOW_MIN } from "./viewing-window";

export type NowState =
  | { kind: "unscheduled" }
  | { kind: "later"; days: number }
  | { kind: "tomorrow" }
  | { kind: "today"; minutesUntil: number }
  | { kind: "soon"; minutesUntil: number }
  | { kind: "onsite"; minutesSince: number }
  | { kind: "needsRecord"; hoursSince: number }
  | { kind: "recorded" };

export type NowAction = "navigate" | "checklist" | "photo" | "record" | "reschedule" | "schedule";

const MIN = 60_000;

/**
 * Pure. `viewed` MUST come from `isListingViewed()` (viewing-state.ts), so a
 * legacy `status=visited` row without viewedAt counts as recorded (A6).
 */
export function viewingNowState(
  input: { plannedViewingAt?: string; viewed: boolean },
  now: Date,
): NowState {
  if (input.viewed) return { kind: "recorded" };
  const planned = parseLocalDateTime(input.plannedViewingAt);
  if (!planned) return { kind: "unscheduled" };
  const diffMin = Math.round((planned.getTime() - now.getTime()) / MIN);
  if (diffMin <= -VIEWING_ONSITE_WINDOW_MIN) return { kind: "needsRecord", hoursSince: Math.floor(-diffMin / 60) };
  if (diffMin <= VIEWING_ARRIVE_EARLY_MIN) return { kind: "onsite", minutesSince: Math.max(0, -diffMin) };
  if (diffMin <= VIEWING_SOON_WINDOW_MIN) return { kind: "soon", minutesUntil: diffMin };
  const days = dayOffset(planned, now);
  if (days === 0) return { kind: "today", minutesUntil: diffMin };
  if (days === 1) return { kind: "tomorrow" };
  return { kind: "later", days };
}

/** `navigate` only when a confirmed location exists; otherwise the card shows 先确认位置. */
export function nowActions(state: NowState, hasConfirmedLocation: boolean): NowAction[] {
  const nav = (list: NowAction[]) => (hasConfirmedLocation ? list : list.filter((a) => a !== "navigate"));
  switch (state.kind) {
    case "soon": return nav(["navigate", "checklist", "photo"]);
    case "onsite": return ["checklist", "photo", "record"];
    case "needsRecord": return ["record", "photo", "reschedule"];
    case "unscheduled": return ["schedule"];
    case "recorded": return [];
    default: return nav(["navigate", "reschedule"]);
  }
}
