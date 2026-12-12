export const inspectionItemIds = [
  "water_pressure", "bathroom_odor", "mold_leak", "mobile_signal", "soundproofing",
  "daylight_view", "appliances", "kitchen_gas", "locks_screens", "neighborhood_night",
] as const;

export type InspectionItemId = typeof inspectionItemIds[number];
export const inspectionStates = ["pass", "issue", "na"] as const;
export type InspectionState = typeof inspectionStates[number];
export type InspectionChecks = Partial<Record<InspectionItemId, InspectionState>>;

export function normalizeInspectionChecks(value: unknown): InspectionChecks | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = value as Record<string, unknown>;
  const checks: InspectionChecks = {};
  for (const id of inspectionItemIds) {
    const state = entries[id];
    if (state === "pass" || state === "issue" || state === "na") checks[id] = state;
  }
  return Object.keys(checks).length ? checks : undefined;
}

export function summarizeInspection(checks?: InspectionChecks) {
  const issueIds = inspectionItemIds.filter(id => checks?.[id] === "issue");
  const passed = inspectionItemIds.filter(id => checks?.[id] === "pass").length;
  return { checked: passed + issueIds.length, passed, issueIds };
}
