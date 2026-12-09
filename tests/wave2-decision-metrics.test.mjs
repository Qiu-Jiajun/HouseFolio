import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { calculateMonthlyTransitFare, isLongCommuteWalk, calculateAllInMonthlyCost } = load("@/lib/algorithm/cost");
const { getAllClientListings } = load("@/lib/local-store/listing-lookup");
const { buildComparisonInput } = load("@/lib/algorithm/comparison");
const { buildCompareExplanationInput } = load("@/lib/ai/compare-explanation-input");
const { sortListings } = load("@/lib/algorithm/portfolio");

test("monthly transit costs preserve unknown and free fares; walking warning starts above 800m", () => {
  assert.equal(calculateMonthlyTransitFare(3.25), 143);
  assert.equal(calculateMonthlyTransitFare(0), 0);
  for (const bad of [undefined, -1, NaN, Infinity]) assert.equal(calculateMonthlyTransitFare(bad), undefined);
  assert.equal(isLongCommuteWalk(800), false);
  assert.equal(isLongCommuteWalk(801), true);
  assert.equal(isLongCommuteWalk(Infinity), false);
  assert.equal(calculateAllInMonthlyCost(5200.125, 132), 5332.13);
  assert.equal(calculateAllInMonthlyCost(5200, undefined), undefined);
});

test("dual sum uses both riders' fares, the longest walk, and an explicit combined veto", t => {
  const locations = ["A", "B", "C"].map(name => ({ id: name, name }));
  const routes = locations.map(({ id }, i) => ({ listingId: "x", anchorId: id, anchorName: id,
    mode: "transit", durationMinutes: [35, 40, 100][i], walkingDistanceMeters: [700, 960, 1800][i], transitCostYuan: [3, 4, 9][i] }));
  const records = { "housefolio:listings": [{ id: "x", rent: 5000, status: "watching", title: "test" }],
    "housefolio:work-locations": locations, "housefolio:commute-results": routes,
    "housefolio:user-preferences": { maxCommuteMinutes: 70, commuteAggregationMode: "dual_sum" } };
  globalThis.window = { localStorage: { getItem: key => JSON.stringify(records[key]) ?? null } };
  t.after(() => { delete globalThis.window; });
  const listing = () => getAllClientListings()[0];
  const combined = listing();
  assert.equal(combined.anchorSummary, "A 35 分钟 + B 40 分钟 = 合计 75 分钟");
  assert.deepEqual(combined.vetoReasons, ["双人合计超通勤 +5 分钟"]);
  const model = buildComparisonInput({listing: combined});
  assert.equal(model.commuteWalkingMeters, 960);
  assert.equal(model.monthlyTransitFare, 308);
  assert.equal(model.allInMonthlyCost, 5308);
  const ai = buildCompareExplanationInput([model]).listings[0];
  for (const key of ["commuteWalkingMeters", "monthlyTransitFare", "allInMonthlyCost"]) assert.ok(!(key in ai));
  delete routes[0].transitCostYuan;
  assert.equal(buildComparisonInput({listing: listing()}).monthlyTransitFare, undefined);
  records["housefolio:user-preferences"].commuteAggregationMode = "dual_max";
  assert.equal(listing().transitDetails.transitCostYuan, 9);
});

test("effective monthly cost sorts by lease costs with unavailable rents last", () => {
  const rows = [{id:"missing"}, {id:"more", rent:5000, serviceFeeMonthly:600}, {id:"less", rent:5300}];
  assert.deepEqual(sortListings(rows, "effectiveCostAsc").map(r => r.id), ["less", "more", "missing"]);
});

test("baseline distances change sign when switching listings and never fill missing amounts", () => {
  const {computeBaselineComparison, formatSignedDelta} = load("@/lib/compare/decision-deltas");
  const models = [{listingId:"a", effectiveMonthlyCost:6000, commuteMinutes:32, allInMonthlyCost:6264},
    {listingId:"b", effectiveMonthlyCost:6830, commuteMinutes:20, initialCashflow:12000}];
  const b = computeBaselineComparison(models, "a").get("b");
  assert.deepEqual(b, {isBaseline:false, effectiveMonthlyDelta:830, commuteMinutesDelta:-12, allInMonthlyDelta:undefined,
    initialCashflowDelta:undefined, areaSqmDelta:undefined});
  const switched = computeBaselineComparison(models, "b");
  assert.equal(switched.get("a").effectiveMonthlyDelta, -830);
  assert.equal(switched.get("b").isBaseline, true);
  assert.equal(formatSignedDelta(830, "/月", true), "+¥830/月");
  assert.equal(formatSignedDelta(-400, "/月", true), "-¥400/月");
  assert.equal(formatSignedDelta(12000, "", true), "+¥12,000");
  assert.equal(formatSignedDelta(-12, " 分钟"), "-12 分钟");
  assert.equal(formatSignedDelta(0, " 分钟"), "持平");
});
