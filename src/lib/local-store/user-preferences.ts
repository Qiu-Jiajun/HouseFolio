import { DEFAULT_CITY_CODE, findCityConfig } from "@/lib/lbs/city-config";
import { zhCN } from "@/content/zh-cn";
import { notifyListingChange } from "./change-events";

export const USER_PREFERENCES_KEY = "housefolio:user-preferences";

export type UserDecisionPreferences = {
  selectedCityCode?: string;
  maxMonthlyCost?: number;
  maxCommuteMinutes?: number;
  requireCivilUtilities?: boolean;
  requireElevator?: boolean;
  excludeSublease?: boolean;
  commuteAggregationMode?: "single_primary" | "dual_max" | "dual_sum";
  primaryAnchorId?: string;
};

export function normalizeUserPreferences(input: unknown): UserDecisionPreferences {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error(zhCN.cityPreferences.invalid);
  }
  const row = input as Record<string, unknown>;
  const result: UserDecisionPreferences = {};
  const invalid = () => { throw new Error(zhCN.cityPreferences.invalid); };
  const code = row.selectedCityCode;
  if (code !== undefined) {
    if (typeof code !== "string" || findCityConfig(code)?.code !== code) return invalid();
    result.selectedCityCode = code;
  }
  for (const key of ["maxMonthlyCost", "maxCommuteMinutes"] as const) {
    const value = row[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return invalid();
    result[key] = value;
  }
  for (const key of ["requireCivilUtilities", "requireElevator", "excludeSublease"] as const) {
    if (row[key] === undefined) continue;
    if (typeof row[key] !== "boolean") return invalid();
    result[key] = row[key];
  }
  const mode = row.commuteAggregationMode;
  if (mode !== undefined) {
    if (mode !== "single_primary" && mode !== "dual_max" && mode !== "dual_sum") return invalid();
    result.commuteAggregationMode = mode;
  }
  if (row.primaryAnchorId !== undefined) {
    if (typeof row.primaryAnchorId !== "string" || !row.primaryAnchorId.trim()) return invalid();
    result.primaryAnchorId = row.primaryAnchorId;
  }
  return result;
}

export function getUserPreferences(): UserDecisionPreferences {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(USER_PREFERENCES_KEY);
  if (!raw) return {};
  try {
    return normalizeUserPreferences(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function getSelectedCityCode() {
  return getUserPreferences().selectedCityCode ?? DEFAULT_CITY_CODE;
}

export function saveUserPreferences(patch: Partial<UserDecisionPreferences>) {
  const next = normalizeUserPreferences({ ...getUserPreferences(), ...patch });
  if (Object.keys(next).length) window.localStorage.setItem(USER_PREFERENCES_KEY, JSON.stringify(next));
  else window.localStorage.removeItem(USER_PREFERENCES_KEY);
  notifyListingChange();
}

export function clearUserPreferences() {
  window.localStorage.removeItem(USER_PREFERENCES_KEY);
  notifyListingChange();
}
