import { normalizeFormaldehydeChecks, normalizeSharedHousingChecks, normalizeSoloSafetyChecks } from "@/lib/viewing/china-safety";
import { normalizeInspectionChecks } from "@/lib/viewing/inspection-checklist";
import { notifyListingChange } from "./change-events";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";

export const LISTING_VIEWING_RECORDS_STORAGE_KEY =
  "housefolio:listing-viewing-records";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeRating(value: unknown): number | undefined {
  if (typeof value !== "number") {
    return undefined;
  }

  if (!Number.isFinite(value) || value < 1 || value > 5) {
    return undefined;
  }

  if (!Number.isInteger(value)) {
    return undefined;
  }

  return value;
}

function normalizeOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export const contactLimits = { contactName: 60, contactChannel: 80, verbalPromises: 500 } as const;
function contactText(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) || undefined : undefined;
}

export function extractTelHref(channel?: string): string | null {
  const match = channel?.trim().match(/^(?:\+)?[\d][\d\s-]*\d$/);
  const digits = match?.[0].replace(/[\s-]/g, "");
  return digits && /^\+?\d{7,15}$/.test(digits) ? "tel:" + digits : null;
}

function normalizeListingViewingRecord(
  value: unknown,
): ListingViewingRecord | null {
  if (!isRecord(value) || typeof value.listingId !== "string") {
    return null;
  }

  const listingId = value.listingId.trim();

  if (!listingId) {
    return null;
  }

  return {
    listingId,
    contactName: contactText(value.contactName, contactLimits.contactName),
    contactChannel: contactText(value.contactChannel, contactLimits.contactChannel),
    verbalPromises: contactText(value.verbalPromises, contactLimits.verbalPromises),
    formaldehydeChecks: normalizeFormaldehydeChecks(value.formaldehydeChecks),
    sharedHousingChecks: normalizeSharedHousingChecks(value.sharedHousingChecks),
    soloSafetyChecks: normalizeSoloSafetyChecks(value.soloSafetyChecks),
    inspectionChecks: normalizeInspectionChecks(value.inspectionChecks),
    expectedRating: normalizeRating(value.expectedRating),
    overallRating: normalizeRating(value.overallRating),
    preVisitMemo: normalizeOptionalString(value.preVisitMemo),
    postVisitImpression: normalizeOptionalString(value.postVisitImpression),
    plannedViewingAt: normalizeOptionalString(value.plannedViewingAt),
    viewedWithoutTime: value.viewedWithoutTime === true ? true : undefined,
    viewedAt: normalizeOptionalString(value.viewedAt),
    updatedAt:
      normalizeOptionalString(value.updatedAt) ?? new Date(0).toISOString(),
  };
}

function saveListingViewingRecords(records: ListingViewingRecord[]): void {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.setItem(
    LISTING_VIEWING_RECORDS_STORAGE_KEY,
    JSON.stringify(records),
  );
  notifyListingChange();
}

export function getListingViewingRecords(): ListingViewingRecord[] {
  if (!isBrowser()) {
    return [];
  }

  const rawValue = window.localStorage.getItem(
    LISTING_VIEWING_RECORDS_STORAGE_KEY,
  );

  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const recordsByListingId = new Map<string, ListingViewingRecord>();

    for (const item of parsed) {
      const normalizedRecord = normalizeListingViewingRecord(item);

      if (!normalizedRecord) {
        continue;
      }

      if (!recordsByListingId.has(normalizedRecord.listingId)) {
        recordsByListingId.set(normalizedRecord.listingId, normalizedRecord);
      }
    }

    return Array.from(recordsByListingId.values());
  } catch {
    return [];
  }
}

export function getListingViewingRecord(
  listingId: string,
): ListingViewingRecord | null {
  return (
    getListingViewingRecords().find((record) => record.listingId === listingId) ??
    null
  );
}

function mergeListingViewingRecord(
  existingRecord: ListingViewingRecord | null,
  nextRecord: Omit<ListingViewingRecord, "updatedAt"> &
    Partial<Pick<ListingViewingRecord, "updatedAt">>,
): ListingViewingRecord {
  const mergedRecord: ListingViewingRecord = {
    ...(existingRecord ?? {
      listingId: nextRecord.listingId,
      updatedAt: new Date(0).toISOString(),
    }),
    listingId: nextRecord.listingId,
    updatedAt: new Date().toISOString(),
  };

  if ("formaldehydeChecks" in nextRecord) {
    mergedRecord.formaldehydeChecks = nextRecord.formaldehydeChecks && normalizeFormaldehydeChecks({
      ...existingRecord?.formaldehydeChecks, ...nextRecord.formaldehydeChecks,
    });
  }
  if ("sharedHousingChecks" in nextRecord) {
    mergedRecord.sharedHousingChecks = nextRecord.sharedHousingChecks && normalizeSharedHousingChecks({
      ...existingRecord?.sharedHousingChecks, ...nextRecord.sharedHousingChecks,
    });
  }
  if ("soloSafetyChecks" in nextRecord) {
    mergedRecord.soloSafetyChecks = nextRecord.soloSafetyChecks && normalizeSoloSafetyChecks({
      ...existingRecord?.soloSafetyChecks, ...nextRecord.soloSafetyChecks,
    });
  }
  if (nextRecord.inspectionChecks) {
    mergedRecord.inspectionChecks = normalizeInspectionChecks({
      ...existingRecord?.inspectionChecks,
      ...normalizeInspectionChecks(nextRecord.inspectionChecks),
    });
  }

  for (const field of Object.keys(contactLimits) as (keyof typeof contactLimits)[]) {
    if (field in nextRecord) mergedRecord[field] = contactText(nextRecord[field], contactLimits[field]);
  }

  if ("expectedRating" in nextRecord) {
    mergedRecord.expectedRating = nextRecord.expectedRating;
  }

  if ("overallRating" in nextRecord) {
    mergedRecord.overallRating = nextRecord.overallRating;
  }

  if ("preVisitMemo" in nextRecord) {
    mergedRecord.preVisitMemo = nextRecord.preVisitMemo;
  }

  if ("postVisitImpression" in nextRecord) {
    mergedRecord.postVisitImpression = nextRecord.postVisitImpression;
  }

  if ("plannedViewingAt" in nextRecord) {
    mergedRecord.plannedViewingAt = nextRecord.plannedViewingAt;
  }

  if ("viewedAt" in nextRecord) {
    mergedRecord.viewedAt = nextRecord.viewedAt;
  }

  if ("viewedWithoutTime" in nextRecord) mergedRecord.viewedWithoutTime = nextRecord.viewedWithoutTime;
  return mergedRecord;
}

export function saveListingViewingRecord(
  nextRecord: Omit<ListingViewingRecord, "updatedAt"> &
    Partial<Pick<ListingViewingRecord, "updatedAt">>,
): ListingViewingRecord {
  const listingId = nextRecord.listingId.trim();

  if (!listingId) {
    throw new Error("listingId is required.");
  }

  const currentRecords = getListingViewingRecords();
  const existingRecord =
    currentRecords.find((record) => record.listingId === listingId) ?? null;
  const mergedRecord = mergeListingViewingRecord(existingRecord, {
    ...nextRecord,
    listingId,
  });
  const otherRecords = currentRecords.filter(
    (record) => record.listingId !== listingId,
  );

  saveListingViewingRecords([mergedRecord, ...otherRecords]);

  return mergedRecord;
}

export function clearListingViewingRecords(): void {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.removeItem(LISTING_VIEWING_RECORDS_STORAGE_KEY);
}

export function deleteListingViewingRecord(listingId: string): void {
  const nextRecords = getListingViewingRecords().filter(
    (record) => record.listingId !== listingId,
  );

  saveListingViewingRecords(nextRecords);
}
