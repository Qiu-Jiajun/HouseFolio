import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const core = load("@/lib/core");

const prefs = load("@/lib/local-store/user-preferences");
const personal = { availableCash: 67891, primaryAnchorId: "paper-anchor", selectedCityCode: "028",
  defaultCommuteDepartureTime: "08:30", housingFundMonthlyCap: 612, iitMarginalTaxRate: 10, tagCounter: 7 };
const solo = core.BUILTIN_RECIPES.find(recipe => recipe.id === "solo-safety-first");

test("every recipe file is registered once and parses as shareable rules", () => {
  const dir = new URL("../src/data/packs/recipes/", import.meta.url);
  const files = fs.readdirSync(dir).filter(file => file.endsWith(".json"));
  assert.deepEqual(files.sort(), core.BUILTIN_RECIPES.map(r => r.id + ".json").sort());
  for (const file of files) {
    const r = core.parseDecisionRecipeJson(fs.readFileSync(new URL(file, dir), "utf8"));
    assert.deepEqual(r, core.BUILTIN_RECIPES.find(entry => entry.id === r.id));
    load("@/lib/packs/compliance-guard").assertPackCompliance(r, { checkLegalWording: true });
  }
});

test("preview has only changed fields and every patch excludes personal preferences", () => {
  for (const r of core.BUILTIN_RECIPES) {
    const before = Object.freeze({ ...personal, excludeSublease: true });
    const changes = core.diffRecipeApplication(before, r);
    assert.ok(changes.some(c => c.field === "focusInspectionIds"));
    assert.ok(changes.every(c => c.after !== c.before && c.field !== "excludeSublease"));
    const patch = core.buildPreferencesPatchFromRecipe(before, r);
    const after = { ...before, ...patch };
    for (const key of Object.keys(personal)) {
      assert.ok(!Object.hasOwn(patch, key));
      assert.equal(after[key], personal[key]);
    }
    assert.deepEqual(core.diffRecipeApplication(after, r), []);
  }
});

test("share projects only the allowed fields and round trips without private data", () => {
  const value = core.exportRecipeFromPreferences({ ...personal, maxMonthlyCost: 2600, byok: "demo-token",
    listings: ["fiction"], photos: ["image"], focusInspectionIds: ["water_pressure"], requireElevator: false });
  const json = JSON.stringify(value);
  for (const word of [...Object.keys(personal), "67891", "paper-anchor", "demo-token", "byok", "listings", "fiction", "photos"]) {
    assert.ok(!json.includes(word), word);
  }
  assert.deepEqual(value.preferencesPreset, { maxMonthlyCost: 2600, requireElevator: false });
  assert.deepEqual(core.parseDecisionRecipeJson(json), value);
});

test("poisoned imports, malformed checks and unsafe preference patches are refused", () => {
  for (const key of [...Object.keys(personal), "listings", "photos", "byok", "apiKey", "secretKey", "contractText",
    "housefolio:byok-credentials", "verbalPromises", "contactChannel", "contactName", "contactPhoneOrWechat", "workLocations"]) {
    assert.throws(() => core.parseDecisionRecipeJson({ ...solo, tags: [{ nested: { [key]: 1 } }] }), /个人信息/);
    assert.throws(() => core.buildPreferencesPatchFromRecipe({}, { ...solo, preferencesPreset: { [key]: 1 } }));
  }
  for (const name of ["138" + "0013" + "8000", "微" + "信号：fiction", "scr" + "ape", "安" + "居客"]) {
    assert.throws(() => core.parseDecisionRecipeJson({ ...solo, name }), /个人信息/);
  }
  for (const patch of [{ focusInspectionIds: ["not-in-list"] }, { focusSafetyIds: ["constructor"] },
    { customChecklistReminders: ["长".repeat(101)] }, { customChecklistReminders: Array(9).fill("提醒") },
    { focusSafetyIds: "nightLightingAndAccess" }]) {
    assert.throws(() => core.parseDecisionRecipeJson({ ...solo, ...patch }));
    assert.throws(() => prefs.normalizeUserPreferences(patch));
  }
  for (const preferencesPreset of [{ unknown: false }, { maxMonthlyCost: -1 }, { requireElevator: "yes" },
    { iitDeductionTier: "bad" }, { commuteAggregationMode: "other" }]) {
    assert.throws(() => core.parseDecisionRecipeJson({ ...solo, preferencesPreset }));
  }
  assert.throws(() => prefs.normalizeUserPreferences({ activeRecipeName: "长".repeat(61) }));
  assert.throws(() => prefs.normalizeUserPreferences({ activeRecipeId: "../invalid" }));
});

function setup(t) {
  const db = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: k => db.get(k) ?? null, setItem: (k, v) => db.set(k, String(v)), removeItem: k => db.delete(k),
  } });
  t.after(() => { delete globalThis.window; });
  const photos = load("@/lib/storage/photos");
  t.mock.method(photos, "getAllPhotos", async () => []);
  t.mock.method(photos, "getListingPhotos", async () => []);
  db.set("housefolio:listings", JSON.stringify([{ id: "fiction", tagNo: 1, title: "纸灯院", rent: 2400,
    layout: "一居", district: "示例区", addressHint: "纸灯院", status: "watching", sourcePlatform: "manual",
    createdAt: "2026-12-12T00:00:00Z" }]));
  return db;
}

test("old and recipe-aware version 1 backups round trip through settings, archive and encrypted archive", async t => {
  const db = setup(t);
  const local = load("@/lib/privacy/local-data");
  const imports = load("@/lib/privacy/local-data-import");
  const archive = load("@/lib/privacy/full-archive");
  const sync = load("@/lib/sync/e2ee-crypto");
  prefs.saveUserPreferences({ ...personal, maxMonthlyCost: 3100 });
  const snapshots = [];
  for (const active of [false, true]) {
    if (active) {
      const original = new Map(db);
      core.diffRecipeApplication(prefs.getUserPreferences(), solo);
      assert.deepEqual(db, original);
      prefs.saveUserPreferences(core.buildPreferencesPatchFromRecipe(prefs.getUserPreferences(), solo));
      assert.deepEqual([...db.keys()], [...original.keys()]);
    }
    const expected = prefs.getUserPreferences();
    for (const key of Object.keys(personal)) assert.equal(expected[key], personal[key]);
    const json = JSON.stringify(local.getLocalHouseFolioDataSnapshot());
    const zip = await archive.buildFullHouseFolioArchiveBytes();
    const key = sync.generateSyncSecret();
    const decrypted = await sync.decryptArchiveBytes(await sync.encryptArchiveBytes(zip, key), key);
    const copies = [imports.parseHouseFolioLocalDataImportJson(json),
      await archive.parseFullHouseFolioArchive(zip), await archive.parseFullHouseFolioArchive(decrypted)];
    assert.equal(JSON.parse(json).schemaVersion, 1);
    if (active) assert.equal(imports.parseHouseFolioLocalDataImportJson(json.replace("locks_screens", "invalid_check")).ok, false);
    snapshots.push({ expected, copies });
  }
  for (const { expected, copies } of snapshots) for (const { payload } of copies) {
    prefs.clearUserPreferences();
    imports.applyHouseFolioLocalDataImportPayload(payload);
    assert.deepEqual(prefs.getUserPreferences(), expected);
  }
});
