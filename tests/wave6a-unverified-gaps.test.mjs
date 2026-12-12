import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const store = load("@/lib/local-store/listing-research");
const { detectUnverifiedGaps: gaps } = load("@/lib/evidence/unverified-gaps");
const { CORE_EVIDENCE_FIELDS } = load("@/types/listing-research");
const listing = { id: "fig", status: "shortlisted", rentalType: "shared" };
const stamp = "2026-12-12T00:00:00Z";
const review = { listingId: "fig", clauseCount: 0, reconciliationSummary: [], highCount: 0 };
const legacy = { id: "old", title: "旧线索", source: "import", severity: "info", detail: "", createdAt: stamp };
const verified = Object.fromEntries(CORE_EVIDENCE_FIELDS.map(k => [k, { level: "L2", updatedAt: stamp }]));

test("missing facts and claims produce stable priorities, including zero fees and missing data with a manual override", () => {
  const expected = ["utilityType", "totalMonthlyFees", "ownershipType", "renovationAir",
    "area", "hasElevator", "registrationSupport", "commute", "shared", "review", "neighborhood"];
  const input = { listing: { ...listing, utilityType: "civil", agencyFeeMonths: 0 }, research: { precheckAnnotations: [legacy] } };
  assert.deepEqual(gaps(input).map(i => i.id), expected);
  assert.deepEqual(gaps(input).filter(i => i.severity === "P0").map(i => i.id), expected.slice(0, 4));
  assert.deepEqual(gaps({ listing, research: { fieldEvidence: verified } }).map(i => i.id), expected);
  assert.ok(gaps(input).every(g => g.title && g.reason && g.suggestedAction && g.aiInvestigationHint));
});

test("confirmed facts close all gaps, but air, shared risks and contract conflicts reopen independently", () => {
  const input = {
    listing: { ...listing, utilityType: "civil", agencyFeeMonths: 0, ownershipType: "agency",
      area: 30, hasElevator: "no", registrationSupport: "no", commuteMinutes: 23 },
    research: { fieldEvidence: verified }, review,
    viewing: { formaldehydeChecks: { odorOrCheapBoard: "none", ventilationMonths: "over_6" },
      sharedHousingChecks: { cleaningRule: "rotation" }, inspectionChecks: { neighborhood_night: "pass" } },
  };
  assert.deepEqual(gaps(input), []);
  for (const odorOrCheapBoard of ["obvious", "slight"]) {
    const result = gaps({ ...input, viewing: { ...input.viewing, formaldehydeChecks: { odorOrCheapBoard },
      sharedHousingChecks: { cleaningRule: "none" } },
      review: { ...review, reconciliationSummary: [{ status: "conflict" }] } });
    assert.deepEqual(result.map(i => i.id), ["airRisk", "contractRisk", "shared"]);
  }
  assert.deepEqual(gaps({ ...input, review: { ...review, highCount: 1 } }).map(g => g.id), ["contractRisk"]);
  assert.deepEqual(gaps({ ...input, evidence: [{ field: "commute", level: "L0" }] }).length, 8);
});

test("promises need review outside shortlist, private profile alone is not verification, unrelated outside clues never verify the neighborhood", () => {
  const result = gaps({ listing: { ...listing, status: "watching" },
    viewing: { verbalPromises: "换窗", sharedHousingChecks: { roommateProfile: "虚构" } },
    research: { precheckAnnotations: [{ ...legacy, title: "押金退还", source: "external-ai" }] } });
  assert.deepEqual(result.slice(-3).map(g => g.id), ["shared", "review", "neighborhood"]);
});

test("Wave 5 research survives append, collapse, delete and a version 1 encrypted full backup with 60 cards", async t => {
  const data = new Map([["housefolio:listings", JSON.stringify([{ id: "fig", title: "云纸院" }])]]);
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k),
  } });
  const key = store.LISTING_RESEARCH_STORAGE_KEY;
  data.set(key, JSON.stringify([{ listingId: "fig", precheckAnnotations: [legacy], fieldEvidence: verified }]));
  const card = { ...legacy, id: "new", source: "external-ai", kind: "question", modelLabel: "甲".repeat(61),
    suggestedQuestion: "问".repeat(145), references: Array(6).fill("证".repeat(210)) };
  assert.equal(store.appendPrecheckAnnotations("fig", [legacy, card, card]), 1);
  store.togglePrecheckAnnotationCollapsed("fig", "new", true);
  const [old, added] = JSON.parse(data.get(key))[0].precheckAnnotations;
  assert.deepEqual(old, legacy);
  assert.deepEqual([added.modelLabel.length, added.suggestedQuestion.length, added.references.length,
    added.references[0].length, added.collapsed], [60, 140, 5, 200, true]);
  assert.equal(store.appendPrecheckAnnotations("fig", Array.from({ length: 62 }, (_, i) =>
    ({ ...card, id: "a" + i, title: "线索" + i }))), 58);
  const expected = store.getListingResearch("fig");
  assert.deepEqual(expected.fieldEvidence, verified);
  const photos = load("@/lib/storage/photos");
  t.mock.method(photos, "getAllPhotos", async () => []);
  t.mock.method(photos, "clearAllListingPhotos", async () => {});
  const archive = load("@/lib/privacy/full-archive");
  const sync = load("@/lib/sync/e2ee-crypto");
  const secret = sync.generateSyncSecret();
  const encrypted = await sync.encryptArchiveBytes(await archive.buildFullHouseFolioArchiveBytes(), secret);
  data.clear();
  await archive.applyFullHouseFolioArchive(await archive.parseFullHouseFolioArchive(await sync.decryptArchiveBytes(encrypted, secret)));
  assert.deepEqual(store.getListingResearch("fig"), expected);
  store.deletePrecheckAnnotation("fig", "new");
  assert.equal(store.getListingResearch("fig").precheckAnnotations.length, 59);
  assert.deepEqual(store.getListingResearch("fig").fieldEvidence, verified);
});
