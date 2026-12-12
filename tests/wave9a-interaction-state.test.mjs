import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { hasActiveThresholdPreferences, evaluateListingThresholdState: threshold } = load("@/lib/algorithm/veto");
const { parsePickSearchParams, nextComparePicks, buildPortfolioPickHref,
  resolveFocusPairOnEnable, resolveFocusPairSwap } = load("@/lib/compare/compare-picks");
const { buildRentMapStatusSummary } = load("@/lib/rent-map/map-summary");
const { mapPivotCopy } = load("@/content/zh-cn");

test("threshold distinguishes inactive, incomplete, violated and fully matched listings", () => {
  const rules = { maxMonthlyCost: 3500, maxCommuteMinutes: 45, requireCivilUtilities: true, requireElevator: true, excludeSublease: true };
  assert.equal(hasActiveThresholdPreferences({ requireElevator: false }), false);
  assert.equal(threshold({}, {}).state, "no_rules");
  assert.equal(hasActiveThresholdPreferences(rules), true);
  const missing = ["budget", "commute", "utilities", "elevator", "sublease"];
  for (const row of [{}, { utilityType: "unknown", hasElevator: "unknown", ownershipType: "unknown" }]) {
    assert.deepEqual(threshold(row, rules), { state: "pending_data", reasons: [], missingCodes: missing });
  }
  const violation = threshold({ rent: 3501 }, rules);
  assert.equal(violation.state, "violated");
  assert.deepEqual(violation.reasons, [{ code: "budget", excess: 1 }]);
  assert.deepEqual(violation.missingCodes, missing.slice(1));
  const listing = { rent: 3500, commuteMinutes: 45, utilityType: "civil", hasElevator: "yes", ownershipType: "agency" };
  assert.equal(threshold(listing, rules).state, "matched");
  const dual = { ...rules, commuteAggregationMode: "dual_max" };
  assert.deepEqual(threshold(listing, dual).missingCodes, ["commute"]);
  assert.equal(threshold(listing, dual, { minutes: 46 }).state, "violated");
});

test("repeated and comma picks append in order without replacing the list view", () => {
  const search = "?pick=a,b&pick=b&pick=&view=list";
  assert.deepEqual(parsePickSearchParams(search), ["a", "b"]);
  const result = buildPortfolioPickHref(search, "c");
  assert.deepEqual(result, { href: "/portfolio?view=list&pick=a&pick=b&pick=c", count: 3, status: "added" });
  assert.deepEqual(nextComparePicks(["a", "a", "b"], "b"), { picks: ["a", "b"], status: "already_picked" });
  assert.equal(buildPortfolioPickHref("?pick=a,b,c,d", "d").status, "already_picked");
  assert.deepEqual(buildPortfolioPickHref("?pick=a,b,c,d", "e"),
    { href: "/portfolio?pick=a&pick=b&pick=c&pick=d", count: 4, status: "limit_reached" });
});

test("focus retains the third baseline and transfers it only when its column is replaced", () => {
  const models = ["a", "b", "c", "d"].map(listingId => ({ listingId }));
  const pair = resolveFocusPairOnEnable(models, [0, 1], "c");
  assert.deepEqual(pair, [2, 0]);
  assert.deepEqual(resolveFocusPairOnEnable(models, pair, "a"), pair);
  assert.deepEqual(resolveFocusPairSwap(models, pair, 0, 3, "c"), { pair: [3, 0], nextBaselineId: "d" });
  assert.deepEqual(resolveFocusPairSwap(models, pair, 1, 3, "c"), { pair: [2, 3], nextBaselineId: "c" });
});

const pin = { located: true, status: "uncalculated" };
const summary = (rows, hasAnchor = true, dual = false) => buildRentMapStatusSummary({ rows, hasAnchor, dual });

test("map distinguishes empty, unlocated, missing destination and uncalculated", () => {
  assert.equal(summary([]).kind, "empty");
  const unlocated = summary([{ ...pin, located: false }], false);
  assert.equal(unlocated.kind, "unlocated");
  assert.match(mapPivotCopy.summary(unlocated, false), /1 套待定位/);
  assert.doesNotMatch(mapPivotCopy.summary(unlocated, false), /达标/);
  assert.equal(summary([pin], false).kind, "missing_anchor");
  assert.equal(summary([pin]).kind, "uncalculated");
});

test("one-sided or outstanding trips never become a completed zero intersection", () => {
  const outside = { ...pin, minutesA: 37, minutesB: 90, status: "single_only" };
  assert.deepEqual(summary([{ ...pin, minutesA: 37 }, { ...pin, located: false }, outside], true, true), {
    kind: "partial_dual", totalVisible: 3, locatedCount: 2, calculatedCount: 1, intersectionCount: 0,
    partialDualCount: 1, unlocatedCount: 1,
  });
  assert.equal(summary([outside, pin], true, true).kind, "uncalculated");
  assert.equal(summary([outside], true, true).kind, "zero_intersection");
  const ready = summary([{ ...pin, minutesA: 37, status: "intersection" }]);
  assert.equal(ready.kind, "ready");
  assert.equal(ready.intersectionCount, 1);
});
