import { DEFAULT_CITY_CODE, findCityConfig } from "@/lib/lbs/city-config";
import { zhCN } from "@/content/zh-cn";
import { notifyListingChange } from "./change-events";

export const USER_PREFERENCES_KEY = "housefolio:user-preferences";

export type UserDecisionPreferences = { selectedCityCode?: string };

export function normalizeUserPreferences(input: unknown): UserDecisionPreferences {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error(zhCN.cityPreferences.invalid);
  }
  if (!("selectedCityCode" in input) || input.selectedCityCode === undefined) return {};
  const code = input.selectedCityCode;
  if (typeof code !== "string" || findCityConfig(code)?.code !== code) {
    throw new Error(zhCN.cityPreferences.invalid);
  }
  return { selectedCityCode: code };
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
  window.localStorage.setItem(USER_PREFERENCES_KEY, JSON.stringify(next));
  notifyListingChange();
}

export function clearUserPreferences() {
  window.localStorage.removeItem(USER_PREFERENCES_KEY);
  notifyListingChange();
}
