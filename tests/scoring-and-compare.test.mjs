import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url,{alias:{"@":fileURLToPath(new URL("../src",import.meta.url))}});
const {calculatePortfolioScores: scores} = load("@/lib/algorithm/score");
const {buildComparisonInputs} = load("@/lib/algorithm/comparison");
const {buildCompareExplanationInput} = load("@/lib/ai/compare-explanation-input");
const item = {id:"a", title:"机密标题", area:48, rent:5000, commuteMinutes:45};

test("绝对量纲、真实成本、缺项与覆盖率",()=>{
  const score = extra => scores([{...item,...extra}])[0];
  const a=score({rent:4950}), b=score({});
  assert.ok(a.rentScore>=b.rentScore && a.rentScore-b.rentScore<=0.5);
  assert.ok(a.totalScore-b.totalScore<=0.2);
  assert.ok(score({rent:4000}).rentScore-score({rent:7000}).rentScore>=3);
  const pair=[{...item,rent:4500},{...item,id:"b",rent:5500}];
  assert.deepEqual(scores(pair), scores([...pair,{...item,id:"outlier",rent:20000}]).slice(0,2));
  assert.ok(score({commuteMinutes:35}).totalScore>=b.totalScore);
  assert.equal(score({rent:3000,effectiveMonthlyCost:5000}).rentScore,b.rentScore);
  for (const key of ["commuteMinutes","area"]) {
    const partial=score({[key]:undefined});
    assert.equal(partial.informationSufficiency,"insufficient");
    assert.ok(partial.totalScore<=b.totalScore && partial.coverage<b.coverage);
  }
  assert.match(b.explanation,/月成本/);
  assert.doesNotMatch(b.explanation,/[a-z]/i);
  assert.equal(b.lifeCircleActive,false);
  const toAi = breakdown => buildCompareExplanationInput([{...buildComparisonInputs([{listing:item}])[0],scoreBreakdown:breakdown}]).listings[0];
  assert.equal(toAi(b).scoreSummary.lifeCircle,undefined);
  assert.equal(toAi(score({lifeCircleScore:0})).scoreSummary.lifeCircle,0);
});
test("比较事实追溯到字段，AI 请求匿名且不含看后原文",()=>{
  const models=buildComparisonInputs([{listing:item,viewing:{overallRating:4,postVisitImpression:"私密印象"}},{listing:{...item,id:"b",rent:7500,utilityType:"commercial",area:15,commuteMinutes:65}, preferences:{maxMonthlyCost:7000}}]);
  assert.ok(models[0].strengths.length && models[1].weaknesses.length && models[1].neutralFacts.length);
  for (const flag of ["highRent","lowArea","longCommute","commercialUtilities"]) assert.ok(models[1].riskFlags.includes(flag));
  assert.equal(models[0].overallRating,4);
  const input=buildCompareExplanationInput(models);
  assert.deepEqual(input.listings.map(x=>x.displayTitle),["房源 A","房源 B"]);
  assert.doesNotMatch(JSON.stringify(input),/机密标题|私密印象/);
});

test("同区位置线索仅供本地判异，AI 载荷只保留填写状态", () => {
  const addresses = ["望京西园", "双井富力城"];
  const models = buildComparisonInputs(addresses.map((name, i) => ({
    listing: { ...item, id: String(i), district: "朝阳区", addressHint: " " + name + " " },
  })));
  assert.deepEqual(models.map(m => m.localAddressHint), addresses);
  assert.ok(models.every(m => m.areaLabel === "已填写地址线索"));
  const input = buildCompareExplanationInput(models);
  assert.ok(input.listings.every(m => m.areaLabel === "已填写地址线索"));
  assert.doesNotMatch(JSON.stringify(input), /localAddressHint|望京西园|双井富力城/);
  const [blank] = buildComparisonInputs([{ listing: { ...item, addressHint: "  " } }]);
  assert.equal(blank.localAddressHint, undefined);
  assert.ok(blank.missingFields.includes("areaLabel") && blank.riskFlags.includes("missingLocation"));
});

test("月成本与通勤标签使用个人上限，等于上限时不触发", () => {
  const flags = (preferences, commuteMinutes = 45, fees = 0) => buildComparisonInputs([{
    listing: { ...item, rent: 7500, commuteMinutes, serviceFeeMonthly: fees }, preferences,
  }])[0].riskFlags;
  for (const prefs of [{ maxMonthlyCost: 10000 }, { maxMonthlyCost: 7500 }, {}]) {
    assert.ok(!flags(prefs).includes("highRent"));
  }
  assert.ok(flags({ maxMonthlyCost: 7500 }, 45, 50).includes("highRent"));
  assert.ok(flags({ maxCommuteMinutes: 40 }).includes("longCommute"));
  assert.ok(!flags({ maxCommuteMinutes: 70 }, 65).includes("longCommute"));
  assert.ok(flags({}, 60).includes("longCommute"));
});
