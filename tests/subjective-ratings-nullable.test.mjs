import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { getSubjectiveAverageScore } = load("@/lib/local-store/listing-lookup");
const { buildComparisonInput } = load("@/lib/algorithm/comparison");
const { normalizeBackupValue } = load("@/lib/privacy/backup-values");

test("均值只计算已填维度，缺项不产生分数", () => {
  for (const [ratings, expected] of [[null, null], [{}, null], [{ light: 5 }, 5],
    [{ light: 4, quiet: 2 }, 3], [{ light: 4, quiet: 2, decoration: 3 }, 3]]) {
    assert.equal(getSubjectiveAverageScore(ratings), expected);
  }
});

test("比较模型保留已填维度，全空仍提示缺少主观评分", () => {
  const listing = { id: "a", title: "A", addressHint: "" };
  for (const ratings of [undefined, {}, { light: NaN }]) {
    const model = buildComparisonInput({ listing, subjectiveRatings: ratings });
    assert.equal(model.subjectiveSummary, undefined);
    assert.ok(model.missingFields.includes("subjectiveSummary"));
    assert.ok(model.riskFlags.includes("missingSubjectiveRating"));
  }
  const partial = buildComparisonInput({ listing, subjectiveRatings: { quiet: 4 } });
  assert.deepEqual(partial.subjectiveSummary, { quiet: 4 });
  assert.ok(!partial.riskFlags.includes("missingSubjectiveRating"));
  assert.ok(!partial.missingFields.includes("subjectiveSummary"));
});

test("导入同时支持旧三项评分与部分评分，拒绝空记录和非法维度", () => {
  const normalize = scores => normalizeBackupValue("housefolio:listing-ratings", [{ listingId: "a", ...scores }]);
  for (const scores of [{ light: 1 }, { quiet: 4, decoration: 5 }, { light: 3, quiet: 3, decoration: 3 }]) {
    assert.deepEqual(normalize(scores), [{ listingId: "a", ...scores }]);
  }
  assert.throws(() => normalize({}));
  for (const light of [false, 0, 6, "3", null, 2.5]) {
    assert.throws(() => normalize({ light }));
    assert.throws(() => normalize({ light, quiet: 4 }));
  }
});
