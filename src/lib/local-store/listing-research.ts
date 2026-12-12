import { check, normalizeListingResearchRecords, normalizePrecheck, normalizeRecord, PRECHECK_LIMIT } from "@/lib/core/research-values";
import type { ListingResearchRecord, PrecheckAnnotation } from "@/types/listing-research";
import { notifyListingChange } from "./change-events";
import { loadLocalListings } from "./listings";

export { normalizeExternalCommute, normalizePrecheck, normalizeListingResearchRecords, PRECHECK_LIMIT } from "@/lib/core/research-values";
export const LISTING_RESEARCH_STORAGE_KEY = "housefolio:listing-research-records";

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
