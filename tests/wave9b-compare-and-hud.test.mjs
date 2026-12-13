import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { QUICK_DEFECT_CHIPS, hasDefectChip, toggleDefectChipInImpression: toggle, resolveNextInspectionIndex: next } =
  load("@/lib/viewing/quick-defect-chips");
const { inspectionItemIds } = load("@/lib/viewing/inspection-checklist");
const { deriveFieldEvidence, recordedCount, verifiedCount } = load("@/lib/evidence/field-evidence");
const { inspectionCopy, researchCopy } = load("@/content/zh-cn");
const title = inspectionCopy.items.water_pressure.title;
const [weak, slow] = QUICK_DEFECT_CHIPS.water_pressure;

test("every inspection item has three or four distinct quick observations", () => {
  for (const id of inspectionItemIds) {
    const chips = QUICK_DEFECT_CHIPS[id];
    assert.ok(chips.length >= 3 && chips.length <= 4);
    assert.equal(new Set(chips).size, chips.length);
  }
});

test("quick observations are exact lines and can be undone without changing handwriting", () => {
  const note = "  第一次看房\n【" + title + "】" + weak + "，想再试试。\n";
  assert.equal(hasDefectChip(note, title, weak), false);
  const added = toggle(note, title, weak);
  assert.equal(hasDefectChip(added, title, weak), true);
  assert.equal(toggle(added, title, weak), note);
  assert.equal(toggle(toggle(undefined, title, weak), title, weak), "");
});

test("several observations coexist and removing a duplicated marker clears only that marker", () => {
  const marker = toggle("", title, weak);
  const mixed = toggle(marker + "\n" + marker, title, slow);
  assert.equal(toggle(mixed, title, weak), toggle("", title, slow));
});

test("automatic advance skips both pass and issue but returns to explicitly unchecked items", () => {
  assert.equal(next({ bathroom_odor: "issue", mold_leak: "pass", mobile_signal: "na" }, 0), 3);
  assert.equal(next({ water_pressure: "pass" }, 9), 1);
});

test("after the last check advance returns to sequential order", () => {
  const all = Object.fromEntries(inspectionItemIds.map(id => [id, "pass"]));
  assert.equal(next(all, 3), 4);
  assert.equal(next(all, 9), 0);
});

test("comparison and card use recorded and verified evidence counts independently", () => {
  const listing = { id: "pine", area: 42, utilityType: "civil", status: "visited" };
  const progress = visit => {
    const fields = deriveFieldEvidence(listing, null, visit);
    return researchCopy.compact(recordedCount(fields), verifiedCount(fields));
  };
  assert.equal(progress(null), "已录 2/8 · 待核对");
  assert.equal(progress({ listingId: listing.id, updatedAt: "2026-12-13T04:00:00Z", inspectionChecks: { water_pressure: "pass" } }),
    "已录 2/8 · 核实 1/8");
});
