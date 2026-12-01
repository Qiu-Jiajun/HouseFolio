import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { aggregateCommute } = load("@/lib/algorithm/commute-aggregation");
const { evaluateListingVeto } = load("@/lib/algorithm/veto");
const prefs = load("@/lib/local-store/user-preferences");
const privacy = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply } = load("@/lib/privacy/local-data-import");
const locations = ["甲", "乙", "丙"].map((name, index) => ({ id: String(index), name }));
function route(index, durationMinutes, mode = "transit") {
  return { anchorId: locations[index].id, anchorName: locations[index].name, durationMinutes, mode };
}

test("双人最长、两人合计和主要工作点各按自己的规则聚合", () => {
  const results = [route(2, 40), route(1, 85), route(0, 10), route(1, 1, "driving")];
  assert.equal(aggregateCommute(results, locations).minutes, 10);
  assert.equal(aggregateCommute(results, locations, { primaryAnchorId: "1" }).minutes, 85);
  assert.equal(aggregateCommute(results, locations, { primaryAnchorId: "missing" }).minutes, 10);
  const longest = aggregateCommute(results, locations, { commuteAggregationMode: "dual_max" });
  assert.equal(longest.minutes, 85);
  assert.equal(longest.representative.anchorId, "1");
  const total = aggregateCommute(results, locations, { commuteAggregationMode: "dual_sum" });
  assert.equal(total.minutes, 95);
  assert.equal(total.scoreMinutes, 47.5);
  assert.deepEqual(total.anchors.map(a => a.durationMinutes), [10, 85, 40]);
  assert.equal(total.representative, undefined);
  assert.equal(aggregateCommute([route(0,10)],locations.slice(0,1),{commuteAggregationMode:"dual_sum"}).minutes,10);
  assert.equal(aggregateCommute([route(0, 10), route(2, 40)], locations, { commuteAggregationMode: "dual_sum" }).minutes, undefined);
  assert.equal(aggregateCommute([], locations).minutes, undefined);
  assert.equal(aggregateCommute([{ anchorName: "甲", mode: "transit", durationMinutes: 25 }], locations).representative.anchorId, "0");
});

const limits = { maxMonthlyCost: 5000, maxCommuteMinutes: 70, requireCivilUtilities: true, requireElevator: true,
  excludeSublease: true, commuteAggregationMode: "dual_max" };
test("真实成本和聚合时长触发准确差额，未知或待核实的居住条件保持待确认", () => {
  const listing = { rent: 5100, utilityType: "commercial", serviceFeeMonthly: 130, hasElevator: "no", ownershipType: "sublease" };
  assert.deepEqual(evaluateListingVeto(listing, limits, { minutes: 85 }), {
    violated: true, reasons: [{ code: "budget", excess: 480 }, { code: "commute", excess: 15 }, { code: "utilities" },
      { code: "elevator" }, { code: "sublease" }],
  });
  assert.deepEqual(evaluateListingVeto({ rent: 4850, hasElevator: "unknown", ownershipType: "unknown", utilityType: "unknown" }, limits,
    { minutes: 70 }), { violated: false, reasons: [] });
  assert.deepEqual(evaluateListingVeto({ commuteMinutes: 100 }, limits).reasons, []);
  assert.deepEqual(evaluateListingVeto({ commuteMinutes: 80 }, { maxCommuteMinutes: 70 }).reasons, [{ code: "commute", excess: 10 }]);
  assert.equal(evaluateListingVeto({ utilityType: "mixed" }, limits).violated, true);
  assert.equal(evaluateListingVeto({}, limits).violated, false);
});

test("必选民水民电时识别自计价，已知民用与待确认口径保留", () => {
  const required = { requireCivilUtilities: true };
  for (const utilityType of ["submetered", "commercial", "mixed"]) {
    assert.deepEqual(evaluateListingVeto({ utilityType }, required).reasons, [{ code: "utilities" }]);
  }
  for (const utilityType of ["civil", "unknown", undefined]) {
    assert.deepEqual(evaluateListingVeto({ utilityType }, required).reasons, []);
  }
  assert.equal(evaluateListingVeto({ utilityType: "submetered" }, {}).violated, false);
});

test("决策偏好可随设置备份往返，拒绝非法类型、数值和模式，保留旧城市配置", async () => {
  const records = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: { getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value), removeItem: key => records.delete(key) } });
  const key = prefs.USER_PREFERENCES_KEY;
  const expected = { ...limits, selectedCityCode: "021", primaryAnchorId: "0" };
  prefs.saveUserPreferences(expected);
  assert.deepEqual(prefs.getUserPreferences(), expected);
  const backup = privacy.getLocalHouseFolioDataSnapshot();
  privacy.clearLocalHouseFolioData();
  const parsed = parse(JSON.stringify(backup));
  assert.equal(parsed.ok, true);
  apply(parsed.payload);
  assert.deepEqual(prefs.getUserPreferences(), expected);
  for (const invalid of [{ maxMonthlyCost: -1 }, { maxCommuteMinutes: "40" }, { requireElevator: 1 },
    { excludeSublease: "yes" }, { commuteAggregationMode: "minimum" }, { primaryAnchorId: [] }]) {
    assert.equal(parse(JSON.stringify({ [key]: invalid })).ok, false);
  }
  const old = parse(JSON.stringify({ [key]: { selectedCityCode: "010" } }));
  assert.equal(old.ok, true);
  apply(old.payload);
  assert.equal(prefs.getSelectedCityCode(), "010");
  assert.equal(prefs.getUserPreferences().maxMonthlyCost, undefined);
  await Promise.resolve();
  delete globalThis.window;
});
