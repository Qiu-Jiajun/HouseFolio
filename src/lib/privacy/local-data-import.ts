import { LISTING_RESEARCH_STORAGE_KEY } from "@/lib/local-store/listing-research";
import { LEASE_HANDOVERS_STORAGE_KEY } from "@/lib/local-store/lease-handovers";
import { CONTRACT_REVIEWS_STORAGE_KEY } from "@/lib/local-store/listing-contract-reviews";
import { notifyListingChange } from "@/lib/local-store/change-events";
import { normalizeBackupValue } from "./backup-values";
import { reconcileTagsAfterImport } from "@/lib/local-store/listing-tags";
export const IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS = [
  LISTING_RESEARCH_STORAGE_KEY,
  LEASE_HANDOVERS_STORAGE_KEY,
  CONTRACT_REVIEWS_STORAGE_KEY,
  "housefolio:listing-contract-checklists",
  "housefolio:photo-categories",
  "housefolio:user-preferences",
  "housefolio:rent-map-samples",
  "housefolio:listings",
  "housefolio:listing-notes",
  "housefolio:listing-ratings",
  "housefolio:listing-status-overrides",
  "housefolio:listing-viewing-records",
  "housefolio:work-locations",
  "housefolio:commute-results",
  "housefolio:legacy-mock-listings-cleaned-v1",
] as const;

export type ImportableHouseFolioLocalStorageKey =
  (typeof IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS)[number];

export type HouseFolioLocalDataImportPayload = Partial<
  Record<ImportableHouseFolioLocalStorageKey, unknown>
>;

export type HouseFolioLocalDataImportParseSuccess = {
  ok: true;
  payload: HouseFolioLocalDataImportPayload;
  importableKeys: ImportableHouseFolioLocalStorageKey[];
  ignoredKeys: string[];
};

export type HouseFolioLocalDataImportParseFailure = {
  ok: false;
  reason: "invalid-json" | "invalid-shape" | "no-importable-keys";
  message: string;
};

export type HouseFolioLocalDataImportParseResult =
  | HouseFolioLocalDataImportParseSuccess
  | HouseFolioLocalDataImportParseFailure;

export type HouseFolioLocalDataImportApplyResult = {
  importedKeys: ImportableHouseFolioLocalStorageKey[];
  skippedKeys: ImportableHouseFolioLocalStorageKey[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isImportableHouseFolioKey(
  key: string,
): key is ImportableHouseFolioLocalStorageKey {
  return IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS.includes(
    key as ImportableHouseFolioLocalStorageKey,
  );
}

function extractRecordFromSnapshotItems(
  items: unknown,
): Record<string, unknown> | null {
  if (!Array.isArray(items)) {
    return null;
  }

  const record: Record<string, unknown> = {};

  for (const item of items) {
    if (!isRecord(item) || typeof item.key !== "string") return null;

    if (item.exists === false) {
      continue;
    }

    record[item.key] = item.value;
  }

  return record;
}

function extractCandidateRecord(value: unknown): Record<string, unknown> | null {
  if (!isRecord(value)) {
    return null;
  }

  if ("items" in value) return extractRecordFromSnapshotItems(value.items);

  if (isRecord(value.data)) {
    return value.data;
  }

  if (isRecord(value.localStorage)) {
    return value.localStorage;
  }

  return value;
}

export function parseHouseFolioLocalDataImportJson(
  jsonText: string,
): HouseFolioLocalDataImportParseResult {
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      reason: "invalid-json",
      message: "导入文件不是有效的 JSON。",
    };
  }

  if (isRecord(parsed) && ((parsed.schemaVersion !== undefined && parsed.schemaVersion !== 1) ||
      (parsed.version !== undefined && !["phase-1-local-demo", "rc1"].includes(String(parsed.version))))) {
    return { ok: false, reason: "invalid-shape", message: "无法识别此备份版本。" };
  }
  const legacy = isRecord(parsed) && parsed.schemaVersion === undefined && parsed.version !== "rc1";
  const candidateRecord = extractCandidateRecord(parsed);

  if (!candidateRecord) {
    return {
      ok: false,
      reason: "invalid-shape",
      message: "导入文件结构不符合 HouseFolio 本地数据格式。",
    };
  }

  const payload: HouseFolioLocalDataImportPayload = {};
  const importableKeys: ImportableHouseFolioLocalStorageKey[] = [];
  const ignoredKeys: string[] = [];

  for (const [key, value] of Object.entries(candidateRecord)) {
    if (isImportableHouseFolioKey(key)) {
      try {
        payload[key] = normalizeBackupValue(key, value, legacy);
      } catch {
        return { ok: false, reason: "invalid-shape", message: key + " 的数据格式无效，导入已取消。" };
      }
      importableKeys.push(key);
    } else {
      ignoredKeys.push(key);
    }
  }

  // Empty version-1 snapshots can predate optional archive sections.
  if (!importableKeys.length && isRecord(parsed) && parsed.app === "HouseFolio" && parsed.schemaVersion === 1 && Array.isArray(parsed.items)) {
    const absent = new Set(parsed.items.filter(item => isRecord(item) && item.exists === false).map(item => item.key));
    const expected = IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS.filter(key =>
      (key !== CONTRACT_REVIEWS_STORAGE_KEY && key !== LEASE_HANDOVERS_STORAGE_KEY &&
       key !== LISTING_RESEARCH_STORAGE_KEY) || absent.has(key));
    if (parsed.items.length === expected.length && expected.every(key => absent.has(key))) {
      return {ok: true, payload, importableKeys, ignoredKeys};
    }
  }
  if (importableKeys.length === 0) {
    return {
      ok: false,
      reason: "no-importable-keys",
      message: "导入文件中没有可识别的 HouseFolio 本地数据键。",
    };
  }

  return {
    ok: true,
    payload,
    importableKeys,
    ignoredKeys,
  };
}

export function applyHouseFolioLocalDataImportPayload(
  payload: HouseFolioLocalDataImportPayload,
): HouseFolioLocalDataImportApplyResult {
  if (typeof window === "undefined") {
    throw new Error("HouseFolio local data import can only run in the browser.");
  }

  const importedKeys: ImportableHouseFolioLocalStorageKey[] = [];
  const skippedKeys: ImportableHouseFolioLocalStorageKey[] = [];

  const storage = window.localStorage;
  const entries = IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS.filter(key => key in payload).map(key => ({
    key, previous: storage.getItem(key), next: JSON.stringify(normalizeBackupValue(key, payload[key])),
  }));
  try {
    for (const entry of entries) {
      storage.setItem(entry.key, entry.next);
      importedKeys.push(entry.key);
    }
  } catch (error) {
    for (const entry of entries.slice(0, importedKeys.length).reverse()) {
      if (entry.previous === null) storage.removeItem(entry.key);
      else storage.setItem(entry.key, entry.previous);
    }
    throw error;
  }

  // G4 §4.3: separate, idempotent, retryable step AFTER the rollback-protected
  // write. A failure here never rolls back the import (T23).
  const tags = reconcileTagsAfterImport(importedKeys);
  if (importedKeys.length && !tags.changed) notifyListingChange();
  return {
    importedKeys,
    skippedKeys,
  };
}
