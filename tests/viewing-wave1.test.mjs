import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { toViewingGroup, getGroupedRows, sortViewingLogRows, getCardTimeState } = load("@/lib/viewing/viewing-log-grouping");
const { isListingViewed, updateViewingState } = load("@/lib/local-store/viewing-state");
const { statusForDecision } = load("@/lib/keytag/listing-axes");
const { currentTriageId, openTriage, triageReducer } = load("@/lib/keytag/triage-machine");
const { saveLocalListing } = load("@/lib/local-store/listings");
const { getAllClientListings } = load("@/lib/local-store/listing-lookup");
const { getListingViewingRecord } = load("@/lib/local-store/listing-viewing-records");
const draft = { id: "a", title: "北京候选", status: "draft", layout: "", district: "", addressHint: "", sourcePlatform: "manual", createdAt: "2026-12-01" };
beforeEach(() => {
  const rows = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: k => rows.get(k) ?? null, setItem: (k,v) => rows.set(k,String(v)), removeItem: k => rows.delete(k),
    },
  });
});

test("日程按计划排序并保留历史已看与原计划时间字段", () => {
  const pending = { listing: draft, record: null, group: toViewingGroup(draft, null) };
  const planned = { ...pending, record: { plannedViewingAt: "2026-12-09T10:00" } };
  const viewed = { ...planned, group: "viewed" };
  assert.deepEqual(sortViewingLogRows([pending, planned], "planned"), [planned, pending]);
  assert.deepEqual(getGroupedRows([viewed, pending]).map(s => s.group), ["pending", "viewed"]);
  assert.equal(getCardTimeState(planned.record, "rejected").value, planned.record.plannedViewingAt);
  assert.equal(getCardTimeState({viewedWithoutTime: true}, "rejected").field, "viewedAt");
});
test("排除、恢复去留独立于看房事实", () => {
  saveLocalListing(draft);
  updateViewingState(draft, statusForDecision(draft.status, "rejected"));
  assert.equal(isListingViewed("rejected", getListingViewingRecord(draft.id)), false);
  const at = "2026-12-09T11:00";
  updateViewingState({ ...draft, status: "rejected" }, "draft", { viewedAt: at });
  updateViewingState(draft, statusForDecision("draft", "rejected"));
  assert.equal(getListingViewingRecord(draft.id).viewedAt, at);
});
test("翻牌排除、跳过、优先及撤销按入场队列持久化", () => {
  const ids = ["a","b","c"];
  ids.forEach(id => saveLocalListing({ ...draft, id }));
  let state = openTriage(ids);
  for (const decision of ["rejected","skip","prioritized"]) {
    const listing = getAllClientListings().find(item => item.id === currentTriageId(state));
    if (decision !== "skip") updateViewingState(listing, statusForDecision(listing.status, decision));
    state = triageReducer(state, { type: "decide", decision });
    assert.equal(triageReducer(state, {type:"decide", decision}), state);
    state = triageReducer(state, { type: "leaveDone" });
  }
  const status = id => getAllClientListings().find(l => l.id === id).status;
  assert.deepEqual(ids.map(status), ["rejected","draft","shortlisted"]);
  state = triageReducer(state, { type: "undo" });
  assert.equal(currentTriageId(state), "c");
  updateViewingState({id:"c", status:status("c")}, "draft");
  assert.deepEqual(ids.map(status), ["rejected","draft","draft"]);
});
