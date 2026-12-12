"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_CITY_CODE } from "@/lib/lbs/city-config";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getSelectedCityCode } from "@/lib/local-store/user-preferences";

export function useSelectedCityCode() {
  return useSyncExternalStore(subscribeToListingChanges, getSelectedCityCode, () => DEFAULT_CITY_CODE);
}
