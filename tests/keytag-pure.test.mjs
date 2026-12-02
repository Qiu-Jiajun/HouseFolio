// G3: pure keytag helpers, all with a FIXED `now` (local time). No Date.now() anywhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { viewingNowState, nowActions } = load("@/lib/keytag/viewing-now");
const { groupViewingAgenda } = load("@/lib/keytag/viewing-agenda");
const { VIEWING_ONSITE_WINDOW_MIN } = load("@/lib/keytag/viewing-window");
const { deriveListingAxes, statusForDecision, portfolioSegmentCounts } = load("@/lib/keytag/listing-axes");
const { sortVetoReasons, cardVetoSummary } = load("@/lib/keytag/veto-order");
const { layoutWord } = load("@/lib/keytag/layout-word");
const triage = load("@/lib/keytag/triage-machine");
const palette = load("@/lib/keytag/palette-query");
const { createVersionedSnapshotStore } = load("@/lib/keytag/versioned-snapshot");
const { createCoverUrlCache } = load("@/lib/keytag/cover-url-cache");
const { rentDisplay } = load("@/lib/keytag/rent-display");
const { evaluateListingVeto } = load("@/lib/algorithm/veto");

const NOW = new Date(2026, 11, 2, 15, 50); // Wed 2026-12-02 15:50 local
const at = (d, h, m) => `2026-12-${String(d).padStart(2, "0")}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

test("现在卡：v2 样例表（15:50）", () => {
  const s = p => viewingNowState({ plannedViewingAt: p, viewed: false }, NOW).kind;
  assert.equal(s(at(2, 16, 30)), "soon");
  assert.equal(s(at(2, 15, 45)), "onsite");
  assert.equal(s(at(2, 12, 0)), "needsRecord");
  assert.equal(s(at(2, 19, 0)), "today");
  assert.equal(s(at(3, 10, 0)), "tomorrow");
  assert.deepEqual(viewingNowState({ plannedViewingAt: at(9, 10, 0), viewed: false }, NOW), { kind: "later", days: 7 });
  assert.equal(s(undefined), "unscheduled");
});
test("A6：旧 status=visited（无 viewedAt）视为已记录", () => {
  const { isListingViewed } = load("@/lib/local-store/viewing-state");
  const viewed = isListingViewed("visited", null);
  assert.equal(viewingNowState({ plannedViewingAt: at(2, 12, 0), viewed }, NOW).kind, "recorded");
});
test("A15：现在卡与日程在同一时间窗边界上结论一致", () => {
  for (const offset of [VIEWING_ONSITE_WINDOW_MIN - 1, VIEWING_ONSITE_WINDOW_MIN, VIEWING_ONSITE_WINDOW_MIN + 1]) {
    const t = new Date(NOW.getTime() - offset * 60_000);
    const p = at(t.getDate(), t.getHours(), t.getMinutes());
    const now = viewingNowState({ plannedViewingAt: p, viewed: false }, NOW).kind === "needsRecord";
    const agenda = groupViewingAgenda([{ plannedViewingAt: p }], NOW)[0].bucket === "overdue";
    assert.equal(now, agenda, `offset ${offset}`);
  }
});
test("现在卡按钮：无确认坐标时不出现导航", () => {
  const soon = viewingNowState({ plannedViewingAt: at(2, 16, 30), viewed: false }, NOW);
  assert.deepEqual(nowActions(soon, true), ["navigate", "checklist", "photo"]);
  assert.deepEqual(nowActions(soon, false), ["checklist", "photo"]);
  assert.deepEqual(nowActions({ kind: "tomorrow" }, false), ["reschedule"]);
});
test("日程分组：v1 用例 + 不产生空组", () => {
  const groups = groupViewingAgenda([
    { id: "plus1h", plannedViewingAt: at(2, 16, 50) },
    { id: "minus2h", plannedViewingAt: at(2, 13, 50) },
    { id: "sun", plannedViewingAt: at(6, 10, 0) },
    { id: "nextMon", plannedViewingAt: at(7, 10, 0) },
    { id: "none" },
  ], NOW);
  assert.deepEqual(groups.map(g => [g.bucket, g.rows.map(r => r.id)]),
    [["overdue", ["minus2h"]], ["today", ["plus1h"]], ["thisWeek", ["sun"]], ["later", ["nextMon"]], ["unscheduled", ["none"]]]);
  const sundayNight = new Date(2026, 11, 6, 20, 0);
  assert.equal(groupViewingAgenda([{ plannedViewingAt: at(6, 23, 30) }], sundayNight)[0].bucket, "today");
});
test("状态两轴：排除不等于已看；旧 visited 算已看；分段计数口径", () => {
  assert.equal(deriveListingAxes({ status: "rejected" }, null).progress, "unscheduled");
  assert.deepEqual(deriveListingAxes({ status: "visited" }, null), { progress: "viewed", viewedWithoutTime: true, decision: "considering", incomplete: false });
  assert.equal(deriveListingAxes({ status: "watching" }, { listingId: "a", viewedWithoutTime: true, updatedAt: "" }).progress, "viewed");
  assert.equal(statusForDecision("visited", "considering"), "visited");
  assert.equal(statusForDecision("shortlisted", "considering"), "watching");
  assert.deepEqual(portfolioSegmentCounts([{ status: "shortlisted" }, { status: "watching" }, { status: "rejected" }]), { active: 2, prioritized: 1, rejected: 1 });
});
test("C3：告警按 超预算 > 水电/转租 > 通勤 > 电梯 排序，同级保留原顺序", () => {
  const { reasons } = evaluateListingVeto(
    { rent: 9000, commuteMinutes: 90, utilityType: "commercial", hasElevator: "no", ownershipType: "sublease" },
    { maxMonthlyCost: 5000, maxCommuteMinutes: 60, requireCivilUtilities: true, requireElevator: true, excludeSublease: true },
  );
  assert.deepEqual(reasons.map(r => r.code), ["budget", "commute", "utilities", "elevator", "sublease"], "RC1 push order");
  assert.deepEqual(sortVetoReasons(reasons).map(r => r.code), ["budget", "utilities", "sublease", "commute", "elevator"]);
  assert.deepEqual(cardVetoSummary(["a", "b", "c"]), { top: "a", more: 2 });
  assert.deepEqual(cardVetoSummary([]), { top: undefined, more: 0 });
});
test("A20：户型字只出受控词，解析不出返回 null", () => {
  assert.deepEqual(layoutWord("2室1厅1卫"), { text: "两居" });
  assert.deepEqual(layoutWord("两室一厅"), { text: "两居" });
  assert.deepEqual(layoutWord("精装开间"), { text: "开间" });
  assert.deepEqual(layoutWord("单间"), { text: "开间" });
  assert.deepEqual(layoutWord("loft复式"), { text: "LOFT" });
  assert.deepEqual(layoutWord("3房"), { text: "三居" });
  for (const free of ["待补充", "", "朝南大阳台", "😀室", "8室2厅"]) assert.equal(layoutWord(free), null);
});
test("A10：快速筛一遍——队列快照、动画中锁输入、撤销回到原卡", () => {
  let s = triage.openTriage(["a", "b", "c"]);
  s = triage.triageReducer(s, { type: "decide", decision: "rejected" });
  const locked = triage.triageReducer(s, { type: "decide", decision: "prioritized" });
  assert.equal(locked, s, "second decide while leaving is ignored");
  assert.equal(triage.triageReducer(s, { type: "undo" }), s, "no undo mid-animation");
  s = triage.triageReducer(s, { type: "leaveDone" });
  assert.equal(triage.currentTriageId(s), "b");
  s = triage.triageReducer(s, { type: "undo" });
  assert.equal(triage.currentTriageId(s), "a");
  assert.deepEqual(s.history, []);
  assert.equal(triage.dragStyleValue(-37.6), "-38", "A9: unitless");
});
test("A14：命令面板——编号查询、输入法回车不跳转", () => {
  assert.deepEqual(["#7", "07", "7号", "＃7", "128", "abc", "0"].map(palette.parseTagQuery), [7, 7, 7, 7, 128, null, null]);
  assert.equal(palette.isImeEnter({ key: "Enter", isComposing: true }), true);
  assert.equal(palette.isImeEnter({ key: "Enter", isComposing: false, keyCode: 229 }), true);
  assert.equal(palette.isImeEnter({ key: "Enter", isComposing: false, keyCode: 13 }), false);
  const list = [{ id: "a", title: "望京 7 号院", district: "朝阳", tagNo: 3 }, { id: "b", title: "回龙观", district: "昌平", tagNo: 7 }];
  assert.deepEqual(palette.filterPaletteListings(list, "7").map(l => l.id), ["b", "a"], "exact tag first");
});
test("坑 4：快照在两次变更之间引用稳定，变更后刷新", () => {
  let reads = 0;
  let fire;
  const store = createVersionedSnapshotStore(() => ({ n: ++reads }), (refresh) => { fire = refresh; return () => { fire = undefined; }; });
  let notified = 0;
  const unsub = store.subscribe(() => { notified += 1; });
  const a = store.getSnapshot();
  assert.equal(store.getSnapshot(), a);
  assert.equal(store.getSnapshot(), a);
  fire();
  const b = store.getSnapshot();
  assert.notEqual(b, a);
  assert.equal(store.getSnapshot(), b);
  assert.equal(notified, 1);
  assert.equal(reads, 2);
  unsub();
  assert.equal(fire, undefined, "source unsubscribed with last listener");
  assert.equal(store.getServerSnapshot(), null);
});
test("坑 4 / A11：封面 URL 缓存——并发去重、LRU 释放、失效后不写回旧数据", async () => {
  let loads = 0, made = 0;
  const revoked = [];
  let release;
  const gate = new Promise(r => { release = r; });
  const cache = createCoverUrlCache(async (id) => { loads += 1; if (id === "slow") await gate; return id === "none" ? null : { id }; },
    { max: 2, createUrl: () => "blob:" + ++made, revokeUrl: u => revoked.push(u) });
  const [x, y] = await Promise.all([cache.get("a"), cache.get("a")]);
  assert.equal(x, y); assert.equal(loads, 1);
  assert.equal(cache.peek("a"), "blob:1");
  assert.equal(await cache.get("none"), null);
  await cache.get("b");
  assert.deepEqual(revoked, ["blob:1"], "LRU evicts and revokes a");
  const slow = cache.get("slow");
  cache.invalidate("slow");
  release();
  assert.equal(await slow, null);
  assert.equal(cache.peek("slow"), undefined);
  cache.clear();
  assert.equal(cache.size(), 0);
});
test("补丁 1：invalidate(A) 不影响同时在加载的 B；旧请求结束不会删掉新请求", async () => {
  const gates = {};
  const wait = id => new Promise(r => { (gates[id] ??= []).push(r); });
  let made = 0;
  const cache = createCoverUrlCache(async id => { await wait(id); return { id }; }, { createUrl: () => "blob:" + ++made, revokeUrl: () => {} });
  const a1 = cache.get("A");
  const b = cache.get("B");
  cache.invalidate("A");
  const a2 = cache.get("A");
  gates.B.shift()();
  assert.notEqual(await b, null, "B survives invalidate(A)");
  assert.equal(cache.peek("B") !== undefined, true);
  gates.A.shift()();
  assert.equal(await a1, null, "stale A discarded");
  assert.equal(cache.get("A"), a2, "newer in-flight A still shared");
  gates.A.shift()();
  assert.notEqual(await a2, null);
});
test("A13 / B5 第 2 层：租金可缺失；真实月均只在与名义不同时给出", () => {
  assert.deepEqual(rentDisplay({}), { kind: "missing" });
  const plain = rentDisplay({ rent: 5000, paymentCycle: "deposit1_pay3" });
  assert.equal(plain.kind, "rent");
  assert.equal(plain.realMonthly, undefined);
  assert.equal(plain.firstPayment, 20000, "押一付三：1 个月押金 + 3 个月租金");
  const fees = rentDisplay({ rent: 5000, serviceFeeMonthly: 300 });
  assert.equal(fees.realMonthly, 5300);
});
