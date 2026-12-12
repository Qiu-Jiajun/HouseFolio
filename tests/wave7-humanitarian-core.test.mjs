import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const core = load("@/lib/core");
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

test("cash cushion boundaries keep the minimum reserve and flag rent loans", () => {
  const check = (rest, monthlyNetCost = 4000) =>
    core.evaluateCashCushion({ initialCashflow: 6000, monthlyNetCost, availableCash: rest + 6000 });
  assert.equal(check(2999, 1000).level, "danger");
  assert.equal(check(3000, 1000).level, "safe");
  assert.equal(check(3999).level, "danger");
  assert.equal(check(4000).level, "tight");
  assert.equal(check(6000).monthsOfRunway, 1.5);
  assert.equal(check(8000).level, "safe");
  assert.equal(check(0, 0).monthsOfRunway, null);
  for (const rest of [-100, 7999]) assert.match(check(rest).rentLoanWarning, /租金贷.*分期付/);
});

test("vacancy crossover includes fees and utilities, with no double counting or extra months", () => {
  const calculate = (expectedVacancyDays, patch) => core.calculateSubleaseVsBreakLease({
    monthlyRent: 3000, depositYuan: 2000, breakPenaltyMonths: 1, monthlyCarryCost: 300, transferFeeYuan: 250,
    remainingMonths: 3, expectedVacancyDays, ...patch });
  assert.deepEqual(calculate(10), { breakLeaseLoss: 3000, subleaseLoss: 1350, savingsYuan: 1650,
    betterOption: "sublease", breakEvenVacancyDays: 25 });
  assert.equal(calculate(25).betterOption, "tie");
  assert.equal(calculate(26).betterOption, "break_lease");
  assert.equal(calculate(0, { transferFeeYuan: 240 }).breakEvenVacancyDays, 2760 / 110);
  assert.equal(calculate(100, { remainingMonths: 1 }).subleaseLoss, 3550);
  assert.equal(calculate(0, { depositYuan: 4000, remainingMonths: 1 }).breakEvenVacancyDays, null);
});

test("confirmation distinguishes missing terms from zero charges and includes promises only", () => {
  const text = core.generateWechatConfirmation({ rent: 2400, paymentCycle: "deposit1_pay3", agencyFeeMonths: 0.5,
    serviceFeeMonthly: 0, propertyFeeMonthly: 50, heatingFeeAnnual: 680, utilityType: "civil",
    freeRentDays: 4, moveInDate: "2027-01-12", registrationSupport: "yes" },
    { verbalPromises: "交房前修好纱窗", contactName: "private-sample" });
  for (const term of ["2400", "押一付三", "1200", "0元/月", "50元/月", "680元/年", "民水民电", "4天",
    "2027-01-12", "支持备案", "交房前修好纱窗", "谢谢"]) assert.ok(text.includes(term), term);
  assert.doesNotMatch(text, /private-sample/);
  assert.match(core.generateWechatConfirmation({}), /待确认/);
});

test("v1 and current JSON, ZIP and decrypted sync retain preferences and safety on the canonical record", async t => {
  setup(t);
  t.mock.method(load("@/lib/storage/photos"), "clearListingPhotos", async () => {});
  const prefs = load("@/lib/local-store/user-preferences");
  const records = load("@/lib/local-store/listing-viewing-records");
  const local = load("@/lib/privacy/local-data");
  const imports = load("@/lib/privacy/local-data-import");
  const archive = load("@/lib/privacy/full-archive");
  const sync = load("@/lib/sync/e2ee-crypto");
  const get = () => records.getListingViewingRecord("fiction");
  const save = patch => records.saveListingViewingRecord({ listingId: "fiction", ...patch });
  const checks = { lockCoreReplacement: "yes", peepholeAndDoorStop: "no", windowLocksAndFloor: "unknown",
    nightLightingAndAccess: "yes", counterpartyIdVerified: "yes" };
  for (const value of [0, 10000000]) assert.equal(prefs.normalizeUserPreferences({availableCash:value}).availableCash, value);
  for (const value of [-1, 10000001]) assert.throws(() => prefs.normalizeUserPreferences({availableCash:value}));
  prefs.saveUserPreferences({ maxMonthlyCost: 3200 });
  save({ expectedRating: 4 });
  const snapshots = [];
  for (const current of [false, true]) {
    if (current) {
      prefs.saveUserPreferences({ availableCash: 9700 });
      save({ soloSafetyChecks: checks });
      save({ verbalPromises: "修纱窗" });
      assert.equal(core.evaluateSoloSafetyRisks(get().soloSafetyChecks).length, 2);
    }
    const json = JSON.stringify(local.getLocalHouseFolioDataSnapshot());
    const zip = await archive.buildFullHouseFolioArchiveBytes();
    const key = sync.generateSyncSecret();
    const decrypted = await sync.decryptArchiveBytes(await sync.encryptArchiveBytes(zip, key), key);
    snapshots.push([current, imports.parseHouseFolioLocalDataImportJson(json),
      await archive.parseFullHouseFolioArchive(zip), await archive.parseFullHouseFolioArchive(decrypted)]);
    if (current) assert.equal(imports.parseHouseFolioLocalDataImportJson(json.replace('"lockCoreReplacement":"yes"', '"lockCoreReplacement":"bad"')).ok, false);
  }
  for (const index of [1, 2, 3]) for (const row of snapshots) {
    imports.applyHouseFolioLocalDataImportPayload(row[index].payload);
    assert.equal(get().expectedRating, 4);
    assert.equal(prefs.getUserPreferences().maxMonthlyCost, 3200);
    assert.equal(prefs.getUserPreferences().availableCash, row[0] ? 9700 : undefined);
    assert.deepEqual(get().soloSafetyChecks, row[0] ? checks : undefined);
  }
  await load("@/lib/local-store/listing-deletion").deleteListingCompletely("fiction");
  assert.equal(get(), null);
  assert.equal(prefs.getUserPreferences().availableCash, 9700);
});
