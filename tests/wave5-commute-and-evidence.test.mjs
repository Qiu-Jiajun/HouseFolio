import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { saveLocalListing, updateLocalListing } = load("@/lib/local-store/listings");
const { findClientListingById } = load("@/lib/local-store/listing-lookup");
const { saveCommuteResults } = load("@/lib/local-store/commute-results");
const { saveListingResearch, getListingResearch } = load("@/lib/local-store/listing-research");
const { buildCompareExplanationListingInput } = load("@/lib/ai/compare-explanation-input");
const { deriveFieldEvidence, verifiedCount } = load("@/lib/evidence/field-evidence");
const { calculateMonthlyTransitFare, isLongCommuteWalk } = load("@/lib/algorithm/cost");
const { saveUserPreferences } = load("@/lib/local-store/user-preferences");
const { CORE_EVIDENCE_FIELDS } = load("@/types/listing-research");
const base = { id: "paper", title: "纸月", status: "watching", commuteMinutes: 70 };
const route = { durationMinutes: 48, summary: "直达", walkingDistanceMeters: 850, transferCount: 1, transitCostYuan: 5 };
const record = { listingId: base.id, externalCommute: [route, { ...route, durationMinutes: 32 }] };
const item = { listingId: base.id, mode: "transit", anchorName: "园区", isMock: true, durationMinutes: 25 };
test.beforeEach(() => {
  const data = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  } });
});

test("real transit beats first measured route, then estimates, then manual time", () => {
  saveLocalListing(base);
  const read = () => findClientListingById(base.id);
  assert.equal(read().commuteSource, "listing");
  saveCommuteResults([item]);
  assert.equal(read().commuteSource, "mockEstimate");
  saveListingResearch(record);
  saveUserPreferences({ maxCommuteMinutes: 45 });
  const external = read();
  assert.deepEqual([external.commuteSource, external.commuteMinutes, external.scoreCommuteMinutes],
    ["externalMeasured", 48, 48]);
  assert.equal(external.transitDetails.transferCount, 1);
  assert.equal(isLongCommuteWalk(external.transitDetails.walkingDistanceMeters), true);
  assert.equal(calculateMonthlyTransitFare(external.transitDetails.transitCostYuan), 220);
  assert.ok(external.vetoCodes.includes("commute"));
  saveCommuteResults([item, { ...item, isMock: false, durationMinutes: 57 }]);
  assert.equal(read().commuteSource, "cachedTransit");
  assert.equal(read().commuteMinutes, 57);
  updateLocalListing(base.id, { addressHint: "新址" });
  assert.equal(read().commuteSource, "externalMeasured");
  assert.equal(getListingResearch(base.id).externalCommute.length, 2);
});

test("external and estimated commute stay within the original comparison contract", () => {
  const model = { strengths: [], weaknesses: [], neutralFacts: [], missingFields: [], riskFlags: [] };
  for (const [from, to] of [["externalMeasured","cachedTransit"], ["mockEstimate","listing"]]) {
    assert.equal(buildCompareExplanationListingInput({ ...model, commuteSource: from }).commuteSource, to);
  }
});

test("eight fields distinguish missing, claimed, measured, on-site and matched contract evidence", () => {
  const listing = { ...base, utilityType: "civil", area: 43, hasElevator: "yes", registrationSupport: "yes",
    serviceFeeMonthly: 0, ownershipType: "landlord_direct" };
  const viewing = { listingId: base.id, updatedAt: "2026-12-13T08:00:00Z", viewedWithoutTime: true,
    formaldehydeChecks: { ventilationMonths: "3_to_6" },
    inspectionChecks: { water_pressure: "pass", daylight_view: "pass", appliances: "pass", neighborhood_night: "pass" } };
  const review = { listingId: base.id, clauseCount: 5, findings: [], missingClauseIds: [], reconciliationSummary: [] };
  const levels = (...args) => deriveFieldEvidence(listing, ...args).map(field => field.level);
  assert.equal(CORE_EVIDENCE_FIELDS.length, 8);
  assert.deepEqual(levels(), ["L0","L0","L0","L0","L0",undefined,"L0","L0"]);
  assert.deepEqual(levels(record, viewing), ["L2","L0","L0","L0","L1","L2","L0","L0"]);
  assert.equal(levels(record, { ...viewing, viewedWithoutTime: undefined })[0], "L0");
  assert.equal(levels(record, { ...viewing, updatedAt: "2025-01-01" })[0], "L0");
  assert.deepEqual(levels(record, viewing, review), levels(record, viewing));
  const matched = ["水电", "物业费", "转租", "备案"].map(topic => ({ topic, status: "matched" }));
  assert.deepEqual(levels(record, viewing, { ...review, reconciliationSummary: matched }),
    ["L3","L3","L0","L3","L1","L2","L0","L3"]);
  const blocked = { ...review, missingClauseIds: ["utility_rates"], findings: [{ riskId: "sublease_authority" }],
    reconciliationSummary: [...matched, { topic: "物业费", status: "conflict" }, { topic: "备案", status: "unmentioned" }] };
  assert.deepEqual(levels(record, viewing, blocked), levels(record, viewing));
  assert.equal(verifiedCount(deriveFieldEvidence(base)), 0);
  assert.equal(verifiedCount(deriveFieldEvidence({ ...base, commuteSource: "cachedTransit" })), 1);
  assert.equal(verifiedCount(deriveFieldEvidence({ ...base, commuteSource: "mockEstimate" })), 0);
});
test("a saved manual correction wins until cleared", () => {
  saveLocalListing(base);
  saveListingResearch({ ...record, fieldEvidence: { commute: { level: "L0", updatedAt: "2026-12-12" } } });
  const commute = () => deriveFieldEvidence(base, getListingResearch(base.id)).find(e => e.field === "commute");
  assert.deepEqual(commute(), { field: "commute", level: "L0", manual: true, automatic: "L1" });
  saveListingResearch({ ...record, fieldEvidence: {} });
  assert.equal(commute().level, "L1");
});
