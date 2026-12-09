import { contractUpgradeCopy } from "@/content/zh-cn";
import { redactContractClauseExcerpt } from "@/lib/contract/ai-safe-input";
import { MISSING_CLAUSE_IDS } from "@/lib/contract/missing-clauses";
import type { ContractRiskId, ContractRiskPriority } from "@/lib/contract/types";
import type { ReconciliationStatus } from "@/lib/contract/promise-reconciliation";
import { notifyListingChange } from "./change-events";
import { loadLocalListings } from "./listings";

export const CONTRACT_REVIEWS_STORAGE_KEY = "housefolio:listing-contract-reviews";
export type ListingContractReviewSummary = {
  listingId: string; reviewedAt: string; clauseCount: number; highCount: number; mediumCount: number; lowCount: number;
  findings: { riskId: ContractRiskId; priority: ContractRiskPriority; clauseIndex: number; matchedPhrases: string[] }[];
  missingClauseIds: string[];
  reconciliationSummary: { topic: string; status: ReconciliationStatus; detail: string }[];
};

function valid(condition: unknown): asserts condition { if (!condition) throw new Error(contractUpgradeCopy.invalid); }
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function count(n: unknown) {
  valid(typeof n === "number" && Number.isSafeInteger(n) && n >= 0);
  return n;
}
function excerpt(text: unknown, length: number) {
  valid(typeof text === "string" && text.trim());
  return redactContractClauseExcerpt(text).slice(0, length);
}
function normalizeReview(row: unknown): ListingContractReviewSummary {
  valid(record(row) && typeof row.listingId === "string" && row.listingId.trim());
  valid(typeof row.reviewedAt === "string" && /^\d{4}-\d\d-\d\dT/.test(row.reviewedAt) && Number.isFinite(Date.parse(row.reviewedAt)));
  valid(Array.isArray(row.findings) && Array.isArray(row.missingClauseIds) && Array.isArray(row.reconciliationSummary));
  const findings = row.findings.map((f: unknown) => {
    valid(record(f) && typeof f.riskId === "string" && Object.hasOwn(contractUpgradeCopy.rules, f.riskId));
    valid(f.priority === "high" || f.priority === "medium" || f.priority === "low");
    valid(Array.isArray(f.matchedPhrases));
    return { riskId: f.riskId as ContractRiskId, priority: f.priority as ContractRiskPriority,
      clauseIndex: count(f.clauseIndex), matchedPhrases: f.matchedPhrases.map(p => excerpt(p, 80)).slice(0, 5) };
  }).slice(0, 60);
  const missingClauseIds = row.missingClauseIds.map((id: unknown) => {
    valid(typeof id === "string" && MISSING_CLAUSE_IDS.some(key => key === id));
    return id;
  });
  const reconciliationSummary = row.reconciliationSummary.map((item: unknown) => {
    valid(record(item) && (item.status === "conflict" || item.status === "matched" || item.status === "unmentioned"));
    return {topic: excerpt(item.topic, 80), status: item.status as ReconciliationStatus, detail: excerpt(item.detail, 120)};
  }).slice(0, 20);
  return {listingId: row.listingId, reviewedAt: row.reviewedAt, clauseCount: count(row.clauseCount),
    highCount: count(row.highCount), mediumCount: count(row.mediumCount), lowCount: count(row.lowCount),
    findings, missingClauseIds: [...new Set(missingClauseIds)], reconciliationSummary};
}
export function normalizeContractReviews(value: unknown): ListingContractReviewSummary[] {
  valid(Array.isArray(value));
  const rows = value.map(normalizeReview);
  valid(new Set(rows.map(row => row.listingId)).size === rows.length);
  return rows;
}
export function getListingContractReviews() {
  if (typeof window === "undefined") return [];
  try { return normalizeContractReviews(JSON.parse(window.localStorage.getItem(CONTRACT_REVIEWS_STORAGE_KEY) ?? "[]")); }
  catch { return []; }
}
export function getListingContractReview(listingId: string) {
  return getListingContractReviews().find(row => row.listingId === listingId) ?? null;
}
function write(rows: ListingContractReviewSummary[]) {
  if (rows.length) window.localStorage.setItem(CONTRACT_REVIEWS_STORAGE_KEY, JSON.stringify(rows));
  else window.localStorage.removeItem(CONTRACT_REVIEWS_STORAGE_KEY);
  notifyListingChange();
}
export function saveListingContractReview(summary: ListingContractReviewSummary) {
  const clean = normalizeReview(summary);
  valid(loadLocalListings().some(row => row.id === clean.listingId));
  write([...getListingContractReviews().filter(row => row.listingId !== clean.listingId), clean]);
  return clean;
}
export function deleteListingContractReview(listingId: string) {
  const rows = getListingContractReviews();
  if (rows.some(row => row.listingId === listingId)) write(rows.filter(row => row.listingId !== listingId));
}
export function clearListingContractReviews() { write([]); }
