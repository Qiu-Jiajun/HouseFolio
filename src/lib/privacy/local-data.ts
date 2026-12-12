import { LISTING_RESEARCH_STORAGE_KEY } from "@/lib/local-store/listing-research";
import { LEASE_HANDOVERS_STORAGE_KEY } from "@/lib/local-store/lease-handovers";
import { CONTRACT_REVIEWS_STORAGE_KEY, getListingContractReviews } from "@/lib/local-store/listing-contract-reviews";
import { zhCN } from "@/content/zh-cn";
import { notifyListingChange } from "@/lib/local-store/change-events";

export type LocalStorageItemSnapshot = {
  key: string;
  label: string;
  exists: boolean;
  count: number;
  value: unknown;
};

export type LocalHouseFolioDataExport = {
  app: "HouseFolio";
  version: "rc1";
  schemaVersion: 1;
  exportedAt: string;
  storageScope: "browser-localStorage";
  items: LocalStorageItemSnapshot[];
};

export const HOUSEFOLIO_LOCAL_STORAGE_KEYS = [
  { key: LISTING_RESEARCH_STORAGE_KEY, label: zhCN.settingsLocalDataPanel.localDataLabels[LISTING_RESEARCH_STORAGE_KEY] },
  { key: LEASE_HANDOVERS_STORAGE_KEY, label: zhCN.settingsLocalDataPanel.localDataLabels[LEASE_HANDOVERS_STORAGE_KEY] },
  { key: CONTRACT_REVIEWS_STORAGE_KEY, label: zhCN.settingsLocalDataPanel.localDataLabels[CONTRACT_REVIEWS_STORAGE_KEY] },
  { key: "housefolio:listing-contract-checklists", label: "签前核对待办" },
  { key: "housefolio:photo-categories", label: "Photo categories" },
  { key: "housefolio:user-preferences", label: "Search preferences" },
  { key: "housefolio:rent-map-samples", label: "Rent map samples" },
  {
    key: "housefolio:listings",
    label: "User-added listings",
  },
  {
    key: "housefolio:listing-notes",
    label: "Listing notes",
  },
  {
    key: "housefolio:listing-ratings",
    label: "Subjective ratings",
  },
  {
    key: "housefolio:listing-status-overrides",
    label: "Listing status overrides",
  },
  {
    key: "housefolio:listing-viewing-records",
    label: "Listing viewing records",
  },
  {
    key: "housefolio:work-locations",
    label: "Work/study locations and commute anchors",
  },
  {
    key: "housefolio:commute-results",
    label: "Commute result summaries",
  },
  {
    key: "housefolio:legacy-mock-listings-cleaned-v1",
    label: "Legacy sample listing cleanup marker",
  },
] as const;

function safeParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function countValue(value: unknown): number {
  if (Array.isArray(value)) {
    return value.length;
  }

  if (value && typeof value === "object") {
    return Object.keys(value).length;
  }

  if (value === null || typeof value === "undefined") {
    return 0;
  }

  return 1;
}

export function getLocalHouseFolioDataSnapshot(): LocalHouseFolioDataExport {
  if (typeof window === "undefined") {
    return {
      app: "HouseFolio",
      version: "rc1",
    schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      storageScope: "browser-localStorage",
      items: [],
    };
  }

  const items = HOUSEFOLIO_LOCAL_STORAGE_KEYS.map((item) => {
    const raw = window.localStorage.getItem(item.key);
    const parsed = raw === null ? null : item.key === CONTRACT_REVIEWS_STORAGE_KEY ? getListingContractReviews() : safeParseJson(raw);

    return {
      key: item.key,
      label: item.label,
      exists: raw !== null,
      count: countValue(parsed),
      value: parsed,
    };
  });

  return {
    app: "HouseFolio",
    version: "rc1",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    storageScope: "browser-localStorage",
    items,
  };
}

export function downloadLocalHouseFolioData() {
  if (typeof window === "undefined") {
    return;
  }

  const snapshot = getLocalHouseFolioDataSnapshot();
  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `housefolio-local-data-${Date.now()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export function clearLocalHouseFolioData() {
  if (typeof window === "undefined") {
    return;
  }

  HOUSEFOLIO_LOCAL_STORAGE_KEYS.forEach((item) => {
    window.localStorage.removeItem(item.key);
  });
  notifyListingChange();
}
