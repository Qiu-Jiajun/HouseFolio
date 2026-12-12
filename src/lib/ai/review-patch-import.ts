import { aiPatchCopy as copy } from "@/content/zh-cn";
import { buildListingTagMap, isTagNo, tagLabel } from "@/lib/keytag/tag-numbers";
import { batchListingNotifications } from "@/lib/local-store/change-events";
import { safeQuestion, saveListingContractChecklist } from "@/lib/local-store/listing-contract-checklists";
import { appendPrecheckAnnotations, getListingResearch, getListingResearchRecords,
  normalizePrecheck, PRECHECK_LIMIT } from "@/lib/local-store/listing-research";
import { loadLocalListings } from "@/lib/local-store/listings";
import type { AiReviewPatchV1, ReviewPreviewItem } from "@/types/ai-review-patch";
import { PRECHECK_KINDS, type PrecheckAnnotation } from "@/types/listing-research";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function envelope(input: unknown) {
  let value = input;
  if (typeof input === "string") {
    const block = input.match(/```(?:json)?\s*([\s\S]*?)```/i);
    try { value = JSON.parse(block?.[1] ?? input.trim()); }
    catch { throw new Error(copy.invalid); }
  }
  const version: Pick<AiReviewPatchV1, "format" | "patchVersion"> = {
    format: "housefolio-ai-review-patch", patchVersion: 1,
  };
  if (Array.isArray(value)) value = { ...version, items: value };
  if (!object(value) || value.format !== version.format || value.patchVersion !== version.patchVersion ||
      !Array.isArray(value.items) || !value.items.length) throw new Error(copy.invalid);
  const date = Date.parse(text(value.generatedAt));
  return {
    items: value.items as unknown[], assistantLabel: text(value.assistantLabel) || copy.external,
    createdAt: (Number.isFinite(date) ? new Date(date) : new Date()).toISOString(),
  };
}

function parseTag(value: unknown) {
  const no = typeof value === "number" ? value : /^#?\d+$/.test(text(value)) ? Number(text(value).replace(/^#/, "")) : 0;
  return isTagNo(no) ? no : undefined;
}

export function parseAiReviewPatch(input: unknown): ReviewPreviewItem[] {
  const patch = envelope(input);
  const tags = buildListingTagMap(loadLocalListings());
  const byTag = new Map([...tags].map(([id, tag]) => [tag.no, id]));
  const notes = new Map(getListingResearchRecords().map(row => [row.listingId, row.precheckAnnotations ?? []]));
  return patch.items.map((raw, index): ReviewPreviewItem => {
    const item = object(raw) ? raw : {};
    const no = parseTag(item.tagNo);
    const listingId = text(item.listingId) || (no && byTag.get(no));
    const local = listingId ? tags.get(listingId) : undefined;
    const title = text(item.title).slice(0, 120);
    const base = { index, title, tag: no ? "#" + tagLabel(no) : local && "#" + local.label };
    if (!title) return { ...base, status: "invalid" };
    if (!listingId || !local || (item.tagNo !== undefined && local.no !== no)) {
      return { ...base, status: "unmatched" };
    }

    // Build a fresh card. No caller-supplied ID, source, nested record or listing mutation is accepted.
    const kind = PRECHECK_KINDS.find(k => item.kind === k) ?? "clue";
    const annotation = normalizePrecheck({
      id: crypto.randomUUID(), source: "external-ai", kind, title, detail: text(item.detail),
      severity: item.severity === "risk" || item.severity === "warn" || item.severity === "info"
        ? item.severity : kind === "risk" ? "risk" : "info",
      modelLabel: text(item.modelLabel) || patch.assistantLabel, createdAt: patch.createdAt,
      suggestedQuestion: text(item.suggestedQuestion),
      references: Array.isArray(item.references) ? item.references.map(text).filter(Boolean) : undefined,
    });
    const prior = notes.get(listingId) ?? [];
    if (prior.some(n => n.source === annotation.source && n.title === title && n.detail === annotation.detail)) {
      return { ...base, status: "duplicate" };
    }
    if (prior.length >= PRECHECK_LIMIT) return { ...base, status: "full" };
    prior.push(annotation);
    notes.set(listingId, prior);
    return { ...base, status: "ready", listingId, annotation };
  });
}

export function applyAiReviewPatch(input: unknown) {
  const rows = parseAiReviewPatch(input);
  const groups = new Map<string, PrecheckAnnotation[]>();
  for (const row of rows) {
    if (row.status !== "ready") continue;
    const group = groups.get(row.listingId) ?? [];
    group.push(row.annotation);
    groups.set(row.listingId, group);
  }
  return batchListingNotifications(() => {
    let added = 0;
    for (const [id, items] of groups) added += appendPrecheckAnnotations(id, items);
    return { added, skipped: rows.length - added };
  });
}

// This explicit user action is separate from accepting a batch of research.
export function adoptAiQuestion(listingId: string, annotationId: string) {
  const card = getListingResearch(listingId)?.precheckAnnotations?.find(n => n.id === annotationId && n.source === "external-ai");
  if (!card) throw new Error(copy.invalid);
  const question = safeQuestion(card.suggestedQuestion || card.title);
  if (!question) throw new Error(copy.invalid);
  saveListingContractChecklist(listingId, [{ id: card.id, text: question, category: "ai", source: "ai" }]);
}
