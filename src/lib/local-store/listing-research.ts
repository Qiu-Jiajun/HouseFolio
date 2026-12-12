import { researchCopy } from "@/content/zh-cn";
import { listingRentalFieldValidators } from "@/types/listing";
import {
  CLAIM_FIELDS, CORE_EVIDENCE_FIELDS, EVIDENCE_LEVELS, PRECHECK_KINDS,
  type ExternalCommuteRoute, type ListingResearchRecord, type PrecheckAnnotation, type PriceClaims,
} from "@/types/listing-research";
import { notifyListingChange } from "./change-events";
import { loadLocalListings } from "./listings";

export const LISTING_RESEARCH_STORAGE_KEY = "housefolio:listing-research-records";

export const PRECHECK_LIMIT = 60;

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error(researchCopy.invalid);
}

function object(value: unknown): asserts value is Record<string, unknown> {
  check(value && typeof value === "object" && !Array.isArray(value));
}

function text(value: unknown, limit = 600) {
  if (value === undefined) return;
  check(typeof value === "string");
  return value.trim().slice(0, limit) || undefined;
}

function required(value: unknown) {
  check(typeof value === "string" && value.trim());
  return value.trim();
}

function timestamp(value: unknown) {
  const date = required(value);
  check(Number.isFinite(Date.parse(date)));
  return date;
}

function choice<T extends string>(value: unknown, options: readonly T[]) {
  check(typeof value === "string" && options.includes(value as T));
  return value as T;
}

function metric(value: unknown) {
  if (value === undefined) return;
  check(typeof value === "number" && Number.isFinite(value) && value >= 0);
  return value;
}

export function normalizeExternalCommute(route: unknown): ExternalCommuteRoute {
  object(route);
  const durationMinutes = metric(route.durationMinutes);
  check(durationMinutes && durationMinutes > 0);
  return {
    summary: required(route.summary).slice(0, 300), durationMinutes,
    anchorName: text(route.anchorName, 100), sourceNote: text(route.sourceNote),
    measuredAt: route.measuredAt === undefined ? undefined : timestamp(route.measuredAt),
    mode: route.mode === undefined ? undefined : choice(route.mode, ["transit", "walking", "cycling", "driving"] as const),
    walkingDistanceMeters: metric(route.walkingDistanceMeters),
    transitCostYuan: metric(route.transitCostYuan), transferCount: metric(route.transferCount),
  };
}

export function normalizePrecheck(value: unknown): PrecheckAnnotation {
  object(value);
  check(value.references === undefined || Array.isArray(value.references));
  check(value.collapsed === undefined || typeof value.collapsed === "boolean");
  return {
    modelLabel: text(value.modelLabel, 60),
    kind: value.kind === undefined ? undefined : choice(value.kind, PRECHECK_KINDS),
    suggestedQuestion: text(value.suggestedQuestion, 140),
    references: value.references?.slice(0, 5).map(item => required(item).slice(0, 200)),
    collapsed: value.collapsed,
    id: required(value.id), title: required(value.title).slice(0, 120), detail: text(value.detail) ?? "",
    source: choice(value.source, ["import", "external-ai", "user"]),
    severity: choice(value.severity, ["info", "warn", "risk"]),
    category: value.category === undefined ? undefined :
      choice(value.category, ["lighting", "photo_authenticity", "fee", "commute", "safety", "other"] as const),
    createdAt: timestamp(value.createdAt),
  };
}

function claims(value: unknown): PriceClaims {
  object(value);
  const result: PriceClaims = {};
  for (const key of CLAIM_FIELDS) {
    const amount = value[key];
    if (amount === undefined) continue;
    check(key === "rent" ? (metric(amount) ?? 0) > 0 : listingRentalFieldValidators[key](amount));
    Object.assign(result, { [key]: amount });
  }
  return result;
}

function normalizeRecord(row: unknown): ListingResearchRecord {
  object(row);
  const record: ListingResearchRecord = {
    listingId: required(row.listingId), externalId: text(row.externalId, 256),
    sourceLabel: text(row.sourceLabel, 100), surroundingNotes: text(row.surroundingNotes),
    lastImportedAt: row.lastImportedAt === undefined ? undefined : timestamp(row.lastImportedAt),
  };
  if (row.externalCommute !== undefined) {
    check(Array.isArray(row.externalCommute));
    record.externalCommute = row.externalCommute.slice(0, 10).map(normalizeExternalCommute);
  }
  if (row.precheckAnnotations !== undefined) {
    check(Array.isArray(row.precheckAnnotations));
    // Preserve the original 30 slots even in old imports with repeated IDs.
    // Each additional card needs an independent target for collapse and delete.
    const notes = row.precheckAnnotations.slice(0, PRECHECK_LIMIT).map(normalizePrecheck);
    record.precheckAnnotations = notes.filter((item, index) =>
      index < 30 || notes.findIndex(other => other.id === item.id) === index);
  }
  if (row.fieldEvidence !== undefined) {
    object(row.fieldEvidence);
    record.fieldEvidence = {};
    for (const [field, entry] of Object.entries(row.fieldEvidence)) {
      object(entry);
      record.fieldEvidence[choice(field, CORE_EVIDENCE_FIELDS)] = {
        level: choice(entry.level, EVIDENCE_LEVELS), updatedAt: timestamp(entry.updatedAt),
      };
    }
  }
  if (row.priceAndClaimHistory !== undefined) {
    check(Array.isArray(row.priceAndClaimHistory));
    record.priceAndClaimHistory = row.priceAndClaimHistory.slice(-20).map((item: unknown) => {
      object(item);
      return { previousAt: timestamp(item.previousAt), changedAt: timestamp(item.changedAt),
        before: claims(item.before), after: claims(item.after) };
    });
  }
  return record;
}

export function normalizeListingResearchRecords(value: unknown) {
  check(Array.isArray(value));
  const rows = value.map(normalizeRecord);
  check(new Set(rows.map(row => row.listingId)).size === rows.length);
  return rows;
}

export function getListingResearchRecords(): ListingResearchRecord[] {
  if (typeof window === "undefined") return [];
  return normalizeListingResearchRecords(JSON.parse(window.localStorage.getItem(LISTING_RESEARCH_STORAGE_KEY) ?? "[]"));
}

export function getListingResearch(listingId: string) {
  return getListingResearchRecords().find(row => row.listingId === listingId) ?? null;
}

function write(rows: ListingResearchRecord[]) {
  if (rows.length) window.localStorage.setItem(LISTING_RESEARCH_STORAGE_KEY, JSON.stringify(rows));
  else window.localStorage.removeItem(LISTING_RESEARCH_STORAGE_KEY);
  notifyListingChange();
}

export function saveListingResearch(record: ListingResearchRecord) {
  const clean = normalizeRecord(record);
  check(loadLocalListings().some(row => row.id === clean.listingId));
  write([...getListingResearchRecords().filter(row => row.listingId !== clean.listingId), clean]);
  return clean;
}

export function deleteListingResearch(listingId: string) {
  const rows = getListingResearchRecords();
  if (rows.some(row => row.listingId === listingId)) write(rows.filter(row => row.listingId !== listingId));
}

function editAnnotations(listingId: string, edit: (notes: PrecheckAnnotation[]) => boolean) {
  check(loadLocalListings().some(row => row.id === listingId));
  // Validate the records but write the original objects so unrelated evidence stays intact.
  const rows: ListingResearchRecord[] = JSON.parse(window.localStorage.getItem(LISTING_RESEARCH_STORAGE_KEY) ?? "[]");
  normalizeListingResearchRecords(rows);
  const row = rows.find(item => item.listingId === listingId);
  const notes = row?.precheckAnnotations ?? [];
  if (!edit(notes)) return;
  if (row) row.precheckAnnotations = notes;
  else rows.push({ listingId, precheckAnnotations: notes });
  write(rows);
}

export function appendPrecheckAnnotations(listingId: string, items: readonly PrecheckAnnotation[]) {
  let added = 0;
  editAnnotations(listingId, notes => {
    for (const item of items) {
      if (notes.length >= PRECHECK_LIMIT) break;
      const clean = normalizePrecheck(item);
      if (notes.some(n => n.title === clean.title && n.detail === clean.detail && n.source === clean.source)) continue;
      if (notes.some(n => n.id === clean.id)) clean.id = crypto.randomUUID();
      notes.push(clean);
      added++;
    }
    return added > 0;
  });
  return added;
}

export function togglePrecheckAnnotationCollapsed(listingId: string, annotationId: string, collapsed: boolean) {
  editAnnotations(listingId, notes => {
    const note = notes.find(n => n.id === annotationId);
    if (!note || note.collapsed === collapsed) return false;
    note.collapsed = collapsed;
    return true;
  });
}

export function deletePrecheckAnnotation(listingId: string, annotationId: string) {
  editAnnotations(listingId, notes => {
    const index = notes.findIndex(n => n.id === annotationId);
    if (index < 0) return false;
    notes.splice(index, 1);
    return true;
  });
}
