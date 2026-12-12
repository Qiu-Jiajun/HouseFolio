import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { deriveFieldEvidence, recordedCount, verifiedCount, isManualWithoutFact, isContractConflictFreeUnmatched } =
  load("@/lib/evidence/field-evidence");
const { detectUnverifiedGaps } = load("@/lib/evidence/unverified-gaps");
const listing = { id: "reed", status: "visited" };
const visit = inspectionChecks => ({ listingId: listing.id, updatedAt: "2026-12-13T03:00:00Z", inspectionChecks });
function onsite(values, checks, field) {
  return deriveFieldEvidence({ ...listing, ...values }, null, visit(checks)).find(item => item.field === field).level;
}

test("checking daylight does not measure area", () => {
  assert.equal(onsite({ area: 32 }, { daylight_view: "pass" }, "area"), "L0");
});

test("appliances cannot verify monthly fees", () => {
  assert.equal(onsite({ serviceFeeMonthly: 100 }, { appliances: "pass" }, "totalMonthlyFees"), "L0");
});

test("night visit cannot verify elevator, the meter check can verify utilities", () => {
  assert.equal(onsite({ hasElevator: "yes" }, { neighborhood_night: "pass" }, "hasElevator"), "L0");
  assert.equal(onsite({ utilityType: "civil" }, { water_pressure: "pass" }, "utilityType"), "L2");
});

test("only the same listing and positively matched contract topic can reach L3", () => {
  const facts = { ...listing, utilityType: "civil", serviceFeeMonthly: 0, ownershipType: "agency", registrationSupport: "yes" };
  const review = { listingId: listing.id, clauseCount: 5, findings: [], missingClauseIds: [], reconciliationSummary: [] };
  const topics = { utilityType: "水电", totalMonthlyFees: "物业费", ownershipType: "权属", registrationSupport: "备案" };
  const fields = report => deriveFieldEvidence(facts, null, null, report).filter(item => item.field in topics);
  for (const { field, level } of fields(review)) {
    assert.equal(level, "L0");
    assert.equal(isContractConflictFreeUnmatched(review, field), true);
    const matched = { ...review, reconciliationSummary: [{ topic: topics[field], status: "matched" }] };
    assert.equal(isContractConflictFreeUnmatched(matched, field), false);
    for (const item of fields(matched)) assert.equal(item.level, item.field === field ? "L3" : "L0");
    assert.ok(fields({ ...matched, listingId: "other" }).every(item => item.level === "L0"));
  }
  assert.equal(isContractConflictFreeUnmatched(review, "area"), false);
  assert.equal(isContractConflictFreeUnmatched({ ...review, missingClauseIds: ["utility_rates"] }, "utilityType"), false);
});

test("only a night check closes the neighborhood gap, related external clues just annotate it", () => {
  const gap = (title, detail = "", state) => detectUnverifiedGaps({ listing,
    research: { precheckAnnotations: [{ title, detail, source: "external-ai" }] },
    viewing: visit({ neighborhood_night: state }) }).find(item => item.id === "neighborhood");
  assert.equal(gap("押金退还").reason, detectUnverifiedGaps({ listing }).find(item => item.id === "neighborhood").reason);
  assert.match(gap("出行", "夜间路灯与噪音", "issue").reason, /已有外部周边线索，仍需本人实地夜看核对/);
  assert.equal(gap("夜间路灯与噪音", "", "pass"), undefined);
});

test("manual evidence without a value counts as neither recorded nor verified", () => {
  const research = { fieldEvidence: { area: { level: "L2" } } };
  const evidence = deriveFieldEvidence({ ...listing, commuteSource: "cachedTransit" }, research);
  assert.equal(recordedCount(evidence), 0);
  assert.equal(verifiedCount(evidence), 0);
  assert.equal(isManualWithoutFact(evidence.find(item => item.field === "area")), true);
  assert.ok(detectUnverifiedGaps({ listing, research, evidence }).some(item => item.id === "area"));
  const filled = deriveFieldEvidence({ ...listing, area: 32, propertyFeeMonthly: 0 }, research);
  assert.deepEqual([recordedCount(filled), verifiedCount(filled)], [2, 1]);
});
