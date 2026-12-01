import { contractUpgradeCopy as copy } from "@/content/zh-cn";
import { redactContractClauseExcerpt } from "@/lib/contract/ai-safe-input";
import type { ChecklistCandidate } from "@/lib/contract/missing-clauses";
import { notifyListingChange } from "./change-events";
import { loadLocalListings } from "./listings";

export const CONTRACT_CHECKLIST_KEY = "housefolio:listing-contract-checklists";
export type ContractChecklistItem = ChecklistCandidate & { listingId: string; checked: boolean; updatedAt: string };

export function safeQuestion(text: string) {
  return redactContractClauseExcerpt(text).replace(/https?:\/\/\S+/gi, "").trim().slice(0, 140);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeContractChecklists(value: unknown): ContractChecklistItem[] {
  if (!Array.isArray(value)) throw new Error(copy.invalid);
  return value.map((row: unknown) => {
    if (!record(row) || typeof row.listingId !== "string" || !row.listingId.trim() ||
        typeof row.id !== "string" || !/^[\w-]{1,100}$/.test(row.id) ||
        typeof row.text !== "string" || !row.text.trim() || row.text.length > 140 ||
        !["rule", "missing", "ai", "verification", "manual"].includes(String(row.category)) ||
        !["rule", "missing", "ai", "manual"].includes(String(row.source)) ||
        typeof row.checked !== "boolean" || typeof row.updatedAt !== "string" ||
        !Number.isFinite(Date.parse(row.updatedAt))) throw new Error(copy.invalid);
    const text = safeQuestion(row.text);
    if (!text) throw new Error(copy.invalid);
    return { listingId: row.listingId, id: row.id, text, category: String(row.category),
      source: row.source as ChecklistCandidate["source"], checked: row.checked, updatedAt: row.updatedAt };
  });
}

function readItems(): ContractChecklistItem[] {
  if (typeof window === "undefined") return [];
  try {
    return normalizeContractChecklists(JSON.parse(window.localStorage.getItem(CONTRACT_CHECKLIST_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

function writeItems(items: ContractChecklistItem[]) {
  if (items.length) window.localStorage.setItem(CONTRACT_CHECKLIST_KEY, JSON.stringify(normalizeContractChecklists(items)));
  else window.localStorage.removeItem(CONTRACT_CHECKLIST_KEY);
  notifyListingChange();
}

export function getListingContractChecklist(listingId: string) {
  return readItems().filter(item => item.listingId === listingId);
}

export function saveListingContractChecklist(listingId: string, selected: readonly ChecklistCandidate[]) {
  if (!loadLocalListings().some(listing => listing.id === listingId)) throw new Error(copy.invalid);
  const items = readItems();
  for (const candidate of selected) {
    const text = safeQuestion(candidate.text);
    if (!text || items.some(item => item.listingId === listingId && item.text === text)) continue;
    const id = candidate.source === "ai" ? crypto.randomUUID() : candidate.id;
    items.push({ ...candidate, id, listingId, text, checked: false, updatedAt: new Date().toISOString() });
  }
  writeItems(items);
}

export function toggleContractChecklistItem(listingId: string, id: string, checked: boolean) {
  const items = readItems();
  const item = items.find(item => item.listingId === listingId && item.id === id);
  if (item) {
    item.checked = checked;
    item.updatedAt = new Date().toISOString();
    writeItems(items);
  }
}

export function clearListingContractChecklist(listingId: string) {
  writeItems(readItems().filter(item => item.listingId !== listingId));
}
