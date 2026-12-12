import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { buildAiDecisionBrief } = load("@/lib/ai/decision-context-export");
const { redactForExternalAi: redact } = load("@/lib/privacy/ai-out-redact");
const { zhCN } = load("@/content/zh-cn");
const { calculateListingRealCost } = load("@/lib/algorithm/cost");
const { calculateChinaNetCost } = load("@/lib/algorithm/china-finance");
const { getAllClientListings } = load("@/lib/local-store/listing-lookup");
const photos = load("@/lib/storage/photos");
const stamp = "2026-12-12T00:00:00Z";
const name = "纸小圆";
const channel = "abc+(.fiction)_[x]";
const profile = "室友样本甲";
const rawClause = "仅存本机条款丙";
const mobile = "+86 199-0000-0000";
const poison = [name, channel, profile, mobile, "微信号：fog_river", "V信 blue_fox", "wx: ash_fox", "加Vpaper66",
  "vx：violet_fox", "QQ号 00000888", "test@example.invalid", "00000000000000000X", "0000 0000 0000 0000",
  "95号楼2单元808室", "A座302", "https://sample.invalid/private?token=neverout"].join("，");
const listing = { id: "neverout", tagNo: 1, rent: 2400, paymentCycle: "deposit1_pay3", miscUpfrontFees: 80, area: 25,
  status: "shortlisted", rentalType: "shared", layout: "一居", district: "云纸区", addressHint: "云纸院",
  sourcePlatform: "manual", sourceUrl: "https://sample.invalid/neverout", title: poison, createdAt: stamp };

function fixture(t) {
  const rows = new Map();
  const set = (key, value) => rows.set("housefolio:" + key, JSON.stringify(value));
  set("listings", [listing, ...Array.from({ length: 11 }, (_, i) => ({ ...listing, tagNo: i + 2, id: "alt" + i,
    rent: 2200, sourceUrl: "https://alt.invalid/" + i }))]);
  const listingId = listing.id;
  set("listing-viewing-records", [{ listingId, contactName: name, contactChannel: channel, verbalPromises: "免服务费 " + poison,
    sharedHousingChecks: { roommateProfile: profile, separateAcMeter: "no" }, expectedRating: 4, overallRating: 5,
    formaldehydeChecks: { odorOrCheapBoard: "slight" }, inspectionChecks: { locks_screens: "pass", appliances: "issue" },
    viewedWithoutTime: true, preVisitMemo: poison, postVisitImpression: poison, updatedAt: stamp }]);
  set("listing-notes", [{ listingId, content: "留意 " + name + channel + " " + poison, createdAt: stamp }]);
  set("listing-ratings", [{ listingId, light: 3, quiet: 4, decoration: 5 }]);
  set("listing-research-records", [{ listingId, surroundingNotes: poison, externalCommute: [
    { summary: poison, durationMinutes: 28, anchorName: name, sourceNote: channel }, { summary: "换乘一次", durationMinutes: 31 }],
    priceAndClaimHistory: [{ previousAt: stamp, changedAt: stamp, before: { rent: 2500 }, after: { rent: 2400 } }],
    precheckAnnotations: [{ id: "clue", createdAt: stamp, source: "external-ai", severity: "warn", title: name, detail: poison,
      suggestedQuestion: channel, references: [profile], modelLabel: mobile }] }]);
  set("listing-contract-reviews", [{ listingId, clauseCount: 3, reviewedAt: stamp, highCount: 1, mediumCount: 0, lowCount: 0,
    findings: [{ priority: "high", riskId: "utility_markup", clauseIndex: 1, matchedPhrases: [rawClause] }],
    missingClauseIds: [], reconciliationSummary: [{ status: "conflict", topic: "水电计费", detail: rawClause }] }]);
  globalThis.window = { localStorage: { getItem: key => rows.get(key) ?? null } };
  t.mock.method(photos, "getListingPhotos", async () => [{ data: "data:image/png;base64,neverout" }]);
  return rows;
}

test("local secrets are literal, mixed accounts, phone variants, addresses and financial IDs are masked", () => {
  const result = redact(poison, [name, channel, profile]);
  assert.equal(result.text.includes(name), false);
  assert.equal(result.text.includes(channel), false);
  assert.doesNotMatch(result.text, /fox|paper66|fog_river|0000|808|302|neverout|example|199|室友样本/);
  for (const category of ["local", "phone", "email", "identity", "door", "link", "bank", "contact"]) {
    assert.ok(result.categories.includes(category), category);
  }
  assert.equal(redact(name + name, [name]).hitCount, 2);
  for (const value of ["199" + "00000000", "+86-199 0000 0000", "000000000000", "0000000000000000000", "12-3-1501",
    "十五栋三单元", "3#楼2单元1501室", "纸路99号", "合同编号:ABCdef", "合同原文：隐私样本"]) {
    assert.ok(redact(value).hitCount > 0);
  }
  assert.equal(redact("南向，通风不错").hitCount, 0);
});

test("both outputs exclude private fields, literal secrets, raw clauses, binaries and any tracking data", async t => {
  const rows = fixture(t);
  const before = [...rows];
  const result = await buildAiDecisionBrief([listing.id]);
  for (const text of [result.markdownPrompt, result.jsonText, JSON.stringify(result.context)]) {
    for (const secret of [name, channel, rawClause, profile, "roommateProfile", "contactName", "contactChannel", "neverout",
      "base64", "https:", "fox", "paper66", "fog_river", "0000", "808室", "302", "example.invalid", "199-"]) {
      assert.equal(text.includes(secret), false, secret);
    }
  }
  assert.ok(result.redactedSummary.hitCount > 10);
  assert.deepEqual([...rows], before);
  assert.deepEqual(JSON.parse(result.jsonText), JSON.parse(JSON.stringify(result.context)));
  assert.match(result.markdownPrompt, /housefolio-ai-review-patch/);
  const privateNotes = await buildAiDecisionBrief([listing.id], { includeNotes: false });
  assert.deepEqual(privateNotes.context.listings[0].fieldEvidence.notes, []);
});

test("ledger, multi-route commute, spreads and evidence come from local facts with no new calculations", async t => {
  fixture(t);
  const { factSheet: f, fieldEvidence: e, unverifiedGaps } = (await buildAiDecisionBrief([listing.id])).context.listings[0];
  const cost = calculateListingRealCost(listing), net = calculateChinaNetCost(listing);
  assert.deepEqual([f.effectiveMonthlyCost, f.netOutOfPocketMonthly, f.fullInitialCashflow, f.rentPerSqm],
    [cost.effectiveMonthlyCost, net.netOutOfPocketMonthly, net.fullInitialCashflow, cost.rentPerSqmMonthly]);
  assert.deepEqual([f.tagNo, f.photoCount, f.commuteSource, f.commuteMinutes, f.externalCommute.length,
    f.channelSpread.spread, f.priceChanges[0].before], ["#01", 1, "externalMeasured", 28, 2, 200, 2500]);
  assert.deepEqual([e.levels.length, e.expectedRating, e.overallRating, e.ratings.light, e.viewed,
    e.inspection.passed.length, e.inspection.issues.length, e.formaldehyde.level, e.sharedRisks.length],
    [8, 4, 5, 3, true, 1, 1, "watch", 1]);
  assert.deepEqual(e.contractReview.highRiskTitles, ["水电计价方式"]);
  assert.deepEqual(e.contractReview.conflicts, ["水电计费"]);
  assert.ok(unverifiedGaps.some(g => g.id === "contractRisk"));
});

test("neutral prompt and ten-home limit apply even to copied source names and repeated selections", async t => {
  const rows = fixture(t);
  const labels = zhCN.addListingForm.sourcePlatformOptions;
  const excluded = [labels.beike, labels.lianjia, labels.xiaohongshu, labels.douban, labels.xianyu, labels.ziroom,
    labels.anjuke, "微" + "信", "爬" + "虫", "抓" + "取", "爬" + "取", "反" + "爬"];
  rows.set("housefolio:listing-notes", JSON.stringify([{ listingId: listing.id, content: excluded.join(" ") }]));
  const result = await buildAiDecisionBrief([listing.id, ...getAllClientListings().map(l => l.id)]);
  assert.equal(result.omittedCount, 2);
  assert.equal(result.context.listings.length, 10);
  for (const word of excluded) assert.equal(result.markdownPrompt.includes(word), false, word);
});
