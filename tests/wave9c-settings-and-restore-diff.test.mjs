import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { computeRestoreDiff } = load("@/lib/privacy/restore-diff");
const { resolveSettingsGroupFromUrl } = load("@/lib/settings/settings-groups");
const { IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS } = load("@/lib/privacy/local-data-import");
const sample = {
  currentListingIds: ["one", "two", "three"], currentPhotoCount: 9,
  incomingPayload: { "housefolio:listings": [{ id: "two" }, { id: "four" }, { id: "four" }, { id: 5 }, null] },
  incomingPhotoCount: 4, isFullArchive: true,
};

test("ZIP diff compares unique real string IDs, group coverage and actual photo totals", () => {
  assert.deepEqual(computeRestoreDiff(sample), {
    currentListingCount: 3, incomingListingCount: 2, localOnlyCount: 2, incomingOnlyCount: 1, overlapCount: 1,
    currentPhotoCount: 9, incomingPhotoCount: 4, isFullArchive: true, coveredGroupCount: 1,
    omittedGroupCount: IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS.length - 1, hasListingsInPayload: true,
  });
});

test("empty source or destination and missing JSON groups have distinct meanings", () => {
  const empty = computeRestoreDiff({ ...sample, currentListingIds: [] });
  assert.equal(empty.incomingOnlyCount, 2);
  assert.equal(empty.localOnlyCount, 0);
  const blank = computeRestoreDiff({ ...sample, incomingPayload: { "housefolio:listings": [] } });
  assert.equal(blank.hasListingsInPayload, true);
  assert.equal(blank.localOnlyCount, 3);
  const partial = computeRestoreDiff({ ...sample, incomingPayload: { "housefolio:listing-notes": [] }, isFullArchive: false });
  assert.equal(partial.hasListingsInPayload, false);
  assert.equal(partial.isFullArchive, false);
  assert.equal(partial.overlapCount, 0);
});

test("all settings anchors still resolve, pairing code and key take priority", () => {
  for (const hash of ["#search", "#city", "#anchors", "#recipes", "#unknown", ""])
    assert.equal(resolveSettingsGroupFromUrl(hash), "criteria");
  for (const hash of ["#backup", "#photos", "#sync", "#k=secret"])
    assert.equal(resolveSettingsGroupFromUrl(hash), "backup");
  for (const hash of ["#byok", "#ai-connect"]) assert.equal(resolveSettingsGroupFromUrl(hash), "tools");
  assert.equal(resolveSettingsGroupFromUrl("#danger"), "danger");
  assert.equal(resolveSettingsGroupFromUrl("#danger", new URLSearchParams("?syncCode=654321").get("syncCode")), "backup");
});
