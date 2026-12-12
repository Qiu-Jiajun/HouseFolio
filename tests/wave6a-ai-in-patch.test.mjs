import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const src = fileURLToPath(new URL("../src", import.meta.url));
const bus = fileURLToPath(new URL("../src/lib/local-store/change-events.ts", import.meta.url));
const load = createJiti(import.meta.url, { alias: { "@": src, "./change-events": bus, "@/lib/local-store/change-events": bus } });
const { parseAiReviewPatch: parse, applyAiReviewPatch: apply, adoptAiQuestion } = load("@/lib/ai/review-patch-import");
const { getListingResearch, LISTING_RESEARCH_STORAGE_KEY: key } = load("@/lib/local-store/listing-research");
const checklists = load("@/lib/local-store/listing-contract-checklists");
const { getAllClientListings } = load("@/lib/local-store/listing-lookup");
const { calculateChinaNetCost } = load("@/lib/algorithm/china-finance");
const { getLocalHouseFolioDataSnapshot } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson, applyHouseFolioLocalDataImportPayload } = load("@/lib/privacy/local-data-import");
const stamp = "2026-12-12T00:00:00.000Z";
const patch = items => ({ format: "housefolio-ai-review-patch", patchVersion: 1, assistantLabel: "演练助手", generatedAt: stamp, items });
const question = { tagNo: "#01", title: "确认电表", suggestedQuestion: "可以看下电表吗？", kind: "question" };
const listingId = "first";
const fieldEvidence = { area: { updatedAt: stamp, level: "L2" } };
const data = new Map();
test.beforeEach(() => {
  data.clear();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k),
  } });
  const set = (k, value) => data.set("housefolio:" + k, JSON.stringify(value));
  const listing = { id: listingId, title: "纸月一", tagNo: 1, rent: 2500, area: 36, status: "shortlisted",
    sourcePlatform: "manual", addressHint: "虚构园", layout: "一居", district: "纸区", createdAt: stamp };
  set("listings", [listing, { ...listing, id: "second", title: "纸月二", tagNo: 2 }]);
  set("listing-notes", [{ listingId, id: "mine", content: "我的记录", createdAt: stamp }]);
  set("listing-ratings", [{ listingId, light: 3, quiet: 5, decoration: 3, updatedAt: stamp }]);
  set("listing-viewing-records", [{ listingId, contactName: "甲样本", overallRating: 5, updatedAt: stamp }]);
  set("listing-research-records", [{ listingId, fieldEvidence, surroundingNotes: "近公园" }]);
});

test("fenced mixed results match local IDs and numeric, padded or prefixed tags without guessing", () => {
  const value = patch([question, { tagNo: 1, title: "甲" }, { tagNo: "02", title: "乙" },
    { listingId: "second", title: "丙" }, { tagNo: "#99", title: "丁" },
    { tagNo: 2, listingId, title: "冲突" }, { listingId: "missing", title: "未知" }, null, question]);
  const before = [...data];
  const result = parse("以下是结论\n```json\n" + JSON.stringify(value) + "\n```");
  assert.deepEqual(result.map(r => r.status), ["ready", "ready", "ready", "ready", "unmatched", "unmatched", "unmatched", "invalid", "duplicate"]);
  assert.deepEqual(result.slice(0, 4).map(r => r.listingId), ["first", "first", "second", "second"]);
  assert.deepEqual([...data], before);
  for (const invalid of ["broken", { ...value, patchVersion: 2 }, { ...value, format: "other" }, []]) {
    assert.throws(() => apply(invalid));
  }
  assert.deepEqual([...data], before);
});

test("hostile writes cannot alter any protected bytes or ledger and notify just once across homes", async () => {
  const old = [...data].filter(([k]) => k !== key);
  const ledger = () => getAllClientListings().map(item => calculateChinaNetCost(item));
  const prior = ledger();
  const evil = { id: "fake", source: "user", rent: 1, area: 900, status: "rejected", notes: "replace",
    overallRating: 1, contactName: "覆盖", contactChannel: "覆盖", fieldEvidence: {}, serviceFeeMonthly: 999,
    effectiveMonthlyCost: 0, netOutOfPocketMonthly: 0, fullInitialCashflow: 1, priceAndClaimHistory: [],
    precheckAnnotations: [], ratings: { light: 0 }, suggestedQuestion: question.suggestedQuestion, collapsed: true };
  let notifications = 0;
  window.addEventListener("housefolio-updated", () => notifications++);
  const value = { ...evil, ...patch([{ ...evil, ...question }, { ...evil, listingId: "second", title: "第二套" },
    { title: "漏签", tagNo: 77 }]) };
  assert.deepEqual(apply(value), { added: 2, skipped: 1 });
  await Promise.resolve();
  assert.equal(notifications, 1);
  assert.deepEqual(ledger(), prior);
  assert.deepEqual([...data].filter(([k]) => k !== key), old);
  const { precheckAnnotations, ...rest } = JSON.parse(data.get(key))[0];
  assert.equal(JSON.stringify(rest), JSON.stringify({ listingId, fieldEvidence, surroundingNotes: "近公园" }));
  const [note] = precheckAnnotations;
  assert.notEqual(note.id, "fake");
  assert.deepEqual(note, { id: note.id, source: "external-ai", modelLabel: "演练助手", createdAt: stamp, kind: "question",
    title: question.title, detail: "", severity: "info", suggestedQuestion: question.suggestedQuestion });
  const bytes = data.get(key);
  assert.equal(apply(value).added, 0);
  assert.equal(data.get(key), bytes);
});

test("bare list appends to the available capacity without replacing history", () => {
  const items = Array.from({ length: 62 }, (_, i) => ({ ...question, title: "问题" + i }));
  assert.deepEqual(apply(JSON.stringify(items)), { added: 60, skipped: 2 });
  assert.equal(parse([question])[0].status, "full");
  assert.equal(getListingResearch(listingId).precheckAnnotations[0].title, "问题0");
  assert.equal(checklists.getListingContractChecklist(listingId).length, 0);
});

test("adopting a #01 question is explicit, idempotent and survives version 1 backup restore", () => {
  apply([question]);
  const [note] = getListingResearch(listingId).precheckAnnotations;
  assert.deepEqual(checklists.getListingContractChecklist(listingId), []);
  adoptAiQuestion(listingId, note.id);
  adoptAiQuestion(listingId, note.id);
  const saved = checklists.getListingContractChecklist(listingId);
  assert.equal(saved.length, 1);
  assert.deepEqual([saved[0].text, saved[0].source, saved[0].checked], [question.suggestedQuestion, "ai", false]);
  const parsed = parseHouseFolioLocalDataImportJson(JSON.stringify(getLocalHouseFolioDataSnapshot()));
  assert.equal(parsed.ok, true);
  data.clear();
  applyHouseFolioLocalDataImportPayload(parsed.payload);
  assert.deepEqual(checklists.getListingContractChecklist(listingId), saved);
  assert.deepEqual(getListingResearch(listingId).precheckAnnotations[0], note);
});
