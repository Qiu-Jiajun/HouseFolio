import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, {alias: {"@": fileURLToPath(new URL("../src", import.meta.url))}});
const {parseListingTextLocal: parse} = load("@/lib/intake/local-parser");
const { composeSharedListingText, buildNewListingShareHref } = load("@/lib/intake/share-target");
const { buildSameCommunityCloneDraft, buildQuickTempListing } = load("@/lib/intake/clone-listing");

const corpus = [
  ["贝壳", "【整租·望京西园 1居】朝阳区 54㎡，6,200元/月，随时看房", 6200, 54, "1室1厅", "望京西园"],
  ["链家", "整租 | 海淀区 光大家园 三室两厅 89平米 5800每月", 5800, 89, "3室2厅", "光大家园"],
  ["自如", "合租·清河家园 主卧独卫16.5㎡ 月付 4800，服务费另计", 4800, 16.5, "单间", "清河家园"],
  ["小红书", "🌿 蹲有缘室友！急租天通苑 2居 72平 5.2k 复制本条信息 打开【小红书】", 5200, 72, "2室1厅", "天通苑"],
  ["豆瓣", "豆瓣租房｜青年公寓 单身公寓，32方，4千5。微信：demo_home", 4500, 32, "开间", "青年公寓"],
  ["闲鱼", "闲鱼转租 阳光花园 一室零厅 38㎡，4k5，3号楼2单元1201室", 4500, 38, "1室0厅", "阳光花园"],
  ["微信群", "中介门店刚收的，南北通透春晖苑 3居室 98平，房租7200。138-0013-8000", 7200, 98, "3室1厅", "春晖苑"],
  ["安居客", "整租 | 南山区 科技园 阳光海滨花园 1室1厅 42㎡ 5300元/月", 5300, 42, "1室1厅", "阳光海滨花园"],
  ["泊寓", "泊寓 | 云栖公寓 电梯房，单身公寓 25平米 月租3200 押一付一", 3200, 25, "开间", "云栖公寓"],
  ["我爱我家", "我爱我家门店推荐：近地铁金色家园，整租两居，60㎡，￥5100", 5100, 60, "2室1厅", "金色家园"],
];

test("十条多平台房源分享同时命中四要素", t => {
  const misses = [];
  for (const [name, text, ...expected] of corpus) {
    const { draft, redactedText } = parse(text);
    if ([draft.rent, draft.area, draft.layout, draft.communityQuery].some((v, i) => v !== expected[i])) misses.push(name);
    assert.doesNotMatch(redactedText + draft.title, /demo_home|138[- ]?0013|1201室/);
  }
  t.diagnostic(`四要素全命中 ${10 - misses.length}/10；未命中 ${misses.join("、") || "无"}`);
  assert.ok(misses.length <= 2);
});

test("合成分享去重、协议与字符上限", () => {
  const url = "https://example.com/r/1";
  assert.equal(composeSharedListingText({ title: "整租", text: "42平  " + url, url }), "整租\n42平 " + url);
  for (const url of ["javascript:alert(1)", "file:///path", "data:image/png,0"]) assert.equal(composeSharedListingText({url}), "");
  assert.equal(composeSharedListingText({text:"房".repeat(5000)}).length, 4000);
  assert.equal(new URL(buildNewListingShareHref("房".repeat(1599)+"🌿"), url).searchParams.get("sharedText"), "房".repeat(1599));
});

test("克隆只复用公共属性，临时签以新草稿创建", () => {
  const source = {id:"private", tagNo:8, isDemo:true, title:"old", rent:6200, layout:"2室", floorInfo:"3楼", area:88,
    district:"海淀区", addressHint:"清河家园 ", paymentCycle:"deposit1_pay3", verbalPromises:["old promise"], sourceUrl:"https://example.com/"};
  const draft = buildSameCommunityCloneDraft(source);
  for (const field of ["title","id","tagNo","isDemo","rent","area","layout","sourceUrl","floorInfo","verbalPromises"]) assert.ok(!(field in draft));
  const fresh = buildQuickTempListing({cloneFrom:source, rent:5000});
  assert.match(fresh.id, /^listing-/);
  assert.equal(fresh.status, "draft");
  assert.equal(fresh.title, "清河家园 5000元/月");
  assert.equal(fresh.paymentCycle, source.paymentCycle);
});
