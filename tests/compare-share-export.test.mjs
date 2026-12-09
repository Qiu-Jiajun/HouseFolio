import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { buildComparisonShareText } = load("@/lib/compare/share-export");
const { buildComparisonInput } = load("@/lib/algorithm/comparison");
const { buildListingTagMap } = load("@/lib/keytag/tag-numbers");
const { shareCopy, zhCN } = load("@/content/zh-cn");
for (const count of [2,3,4]) test(count + " 套房微信分享仅输出白名单字段", () => {
  const listings = Array.from({length:count},(_,i)=>({id:"listing-"+i,tagNo:i+6,title:"房源"+i, district:"朝阳",
    layout:"一居",addressHint:"柳芳北里"+i,status:"watching",rent:i===0 ? undefined : 5200,area:42,vetoReasons:["超出个人预算"]}));
  const secrets={contactName:"私密姓名", contactChannel:"13900009999",verbalPromises:"仅给本人的口头承诺",
    postVisitImpression:"私有看后原文",preVisitMemo:"私有看前笔记",wechat:"wx_private_channel"};
  const models=listings.map(listing=>({...buildComparisonInput({listing,viewing:{...secrets,overallRating:4,inspectionChecks:{water_pressure:"issue"}}}),...secrets}));
  const text=buildComparisonShareText(models,buildListingTagMap(listings,0));
  listings.forEach((l,i)=>{assert.ok(text.includes(l.addressHint)); assert.ok(text.includes("#0"+(i+6)));});
  for(const value of [shareCopy.real,shareCopy.upfront,zhCN.common.pending,"超出个人预算","已查 1/10","隐患 1 项","4/5"])assert.ok(text.includes(value),value);
  for(const value of [...Object.keys(secrets),...Object.values(secrets)])assert.equal(text.includes(value),false,value);
});

test("share includes known monthly fare and flags walks over 800 meters", () => {
  const listing = {id:"walk", title:"test", status:"watching", transitDetails:{walkingDistanceMeters:960,transitCostYuan:6}};
  const share = () => buildComparisonShareText([buildComparisonInput({listing})], new Map());
  assert.match(share(), /含通勤车费约 ¥264\/月/);
  assert.match(share(), /公交步行 960m · 步行偏远 >800m/);
  listing.transitDetails = {walkingDistanceMeters:800};
  assert.doesNotMatch(share(), /步行偏远|含通勤车费/);
});
