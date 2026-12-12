import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { calculateListingRealCost: cost } = load("@/lib/algorithm/cost");
const { parseListingTextLocal: parse } = load("@/lib/intake/local-parser");
const { validateIntakeFields } = load("@/lib/ai/listing-intake-provider");
const { normalizeBackupValue } = load("@/lib/privacy/backup-values");
const { parseHouseFolioLocalDataImportJson, applyHouseFolioLocalDataImportPayload } = load("@/lib/privacy/local-data-import");
const { getLocalHouseFolioDataSnapshot, clearLocalHouseFolioData } = load("@/lib/privacy/local-data");
const { loadLocalListings, saveLocalListing } = load("@/lib/local-store/listings");

const rentalFields = {
  paymentCycle: "deposit1_pay3", agencyFeeMonths: 0.5, serviceFeeMonthly: 300,
  propertyFeeMonthly: 180, heatingFeeAnnual: 2400, utilityType: "commercial",
  floorInfo: "6/6层", hasElevator: "no", orientation: "south_north", ownershipType: "sublease", moveInDate: "2026-12-15",
};

test("合同费用、水电估算、单位面积成本和首笔现金流分别折算", () => {
  const listing = { ...rentalFields, rent: 4500, area: 45 };
  assert.deepEqual(cost(listing), {
    nominalRentMonthly: 4500, agencyFeeOneTime: 2250, agencyFeeAmortizedMonthly: 188,
    serviceFeeMonthly: 300, propertyFeeMonthly: 180, heatingFeeMonthly: 200,
    contractualMonthlyCost: 5368, utilitySurchargeEstimateMonthly: 250, effectiveMonthlyCost: 5618,
    hiddenMonthlyDelta: 1118, rentPerSqmMonthly: 124.8, depositMonths: 1, firstPayMonths: 3, initialCashflow: 21150,
    costFlags: ["commercial_utilities", "high_upfront_cashflow", "walkup_building", "sublease_verify_owner"],
  });
  const sixMonths = cost({ rent: 4801, agencyFeeMonths: 0.5, heatingFeeAnnual: 1810 }, { leaseMonths: 6 });
  assert.equal(sixMonths.agencyFeeOneTime, 2401);
  assert.equal(sixMonths.agencyFeeAmortizedMonthly, 400);
  assert.equal(sixMonths.heatingFeeMonthly, 151);
});

test("六种已知押付周期与未知周期，四倍月租即标记首笔较高", () => {
  for (const [cycle, deposit, first] of [
    ["deposit1_pay1", 1, 1], ["deposit1_pay3", 1, 3], ["deposit1_pay6", 1, 6],
    ["deposit1_pay12", 1, 12], ["deposit2_pay1", 2, 1], ["deposit2_pay3", 2, 3],
  ]) {
    const result = cost({ rent: 1000, paymentCycle: cycle });
    assert.deepEqual([result.depositMonths, result.firstPayMonths, result.initialCashflow], [deposit, first, (deposit + first) * 1000]);
    assert.equal(result.costFlags.includes("high_upfront_cashflow"), deposit + first >= 4);
  }
  for (const paymentCycle of ["other", undefined]) {
    const result = cost({ rent: 3000, area: 0, paymentCycle });
    assert.equal(result.effectiveMonthlyCost, 3000);
    assert.equal(result.hiddenMonthlyDelta, 0);
    assert.equal(result.rentPerSqmMonthly, undefined);
    assert.equal(result.initialCashflow, undefined);
    assert.equal(result.depositMonths, undefined);
    assert.equal(result.firstPayMonths, undefined);
  }
  for (const rent of [undefined, 0, -1]) assert.equal(cost({ rent }), undefined);
  for (const [utilityType, estimate] of [[undefined, 0], ["unknown", 0], ["civil", 0], ["mixed", 150], ["submetered", 150], ["commercial", 250]]) {
    const result = cost({ rent: 1000, utilityType });
    assert.equal(result.utilitySurchargeEstimateMonthly, estimate);
    assert.equal(result.costFlags.includes("submetered_utilities"), utilityType === "submetered");
  }
});

test("粘贴完整转租文案，费用、房况和入住日期均从原文提取", () => {
  const parsed = parse("个人转租 两居室45㎡ 月租4500，押一付三，半个月中介费，服务费300/月、物业费180/月、取暖费2400/年。商水商电，6/6层步梯，南北通透。2026年12月15日入住。");
  for (const [key, value] of Object.entries(rentalFields)) {
    assert.equal(parsed.draft[key], value, key);
    assert.equal(parsed.fieldSources[key], "regex", key);
  }
  assert.equal(parsed.draft.rent, 4500);
  assert.equal(cost(parsed.draft).initialCashflow, 21150);
});

test("房东直租、免中介和电梯楼层可提取，具体门牌不作为楼层", () => {
  const { draft } = parse("房东直租｜12/18层，电梯房朝南，民水民电，免中介，押1付3。2026-12-15可入住");
  const expected = { ownershipType: "landlord_direct", floorInfo: "12/18层", hasElevator: "yes", orientation: "south",
    utilityType: "civil", agencyFeeMonths: 0, paymentCycle: "deposit1_pay3", moveInDate: "2026-12-15" };
  for (const [key, value] of Object.entries(expected)) assert.equal(draft[key], value, key);
  for (const door of ["3号楼2单元601室", "8栋1203房", "2单元301室", "门牌号 1201"]) {
    assert.equal(parse("业主直租 " + door).draft.floorInfo, undefined, door);
  }
  for (const [text, cycle] of [["押一付一", "deposit1_pay1"], ["押二付一", "deposit2_pay1"], ["押二付三", "deposit2_pay3"],
    ["押一半年付", "deposit1_pay6"], ["押一付六", "deposit1_pay6"], ["押一年付", "deposit1_pay12"], ["押一付十二", "deposit1_pay12"]]) {
    assert.equal(parse(text).draft.paymentCycle, cycle, text);
  }
  for (const text of ["租金年付", "租金半年付"]) {
    const draft = parse("月租4500，" + text).draft;
    assert.equal(draft.paymentCycle, undefined);
    assert.equal(cost(draft).initialCashflow, undefined);
  }
  assert.equal(parse("房东直租，禁止转租").draft.ownershipType, "landlord_direct");
  assert.equal(parse("不得转租").draft.ownershipType, undefined);
  assert.equal(parse("可入住日期：2026年12月8日").draft.moveInDate, "2026-12-08");
  const managed = parse("自如 6楼 朝东 商电民水 管理费300/月 供暖费1800 一个月中介费").draft;
  assert.equal(managed.ownershipType, "managed_brand");
  assert.equal(managed.floorInfo, "6楼");
  assert.equal(managed.utilityType, "mixed");
  assert.equal(managed.serviceFeeMonthly, 300);
  assert.equal(managed.heatingFeeAnnual, 1800);
  assert.equal(managed.agencyFeeMonths, 1);
  assert.equal(managed.rent, undefined);
});

test("新房源经设置快照、清空和导入完整恢复，历史备份仍可用", () => {
  const items = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: key => items.delete(key),
  } });
  const base = { id: "r1", title: "南向两居", sourcePlatform: "manual", layout: "", addressHint: "", district: "", status: "draft", createdAt: "" };
  saveLocalListing({ ...base, ...rentalFields, agencyFeeMonths: 0 });
  const before = loadLocalListings();
  const snapshot = getLocalHouseFolioDataSnapshot();
  assert.deepEqual(snapshot.items.find(item => item.key === "housefolio:listings").value, before);
  clearLocalHouseFolioData();
  assert.deepEqual(loadLocalListings(), []);
  const restored = parseHouseFolioLocalDataImportJson(JSON.stringify(snapshot));
  assert.equal(restored.ok, true);
  applyHouseFolioLocalDataImportPayload(restored.payload);
  assert.deepEqual(loadLocalListings(), before);

  const legacy = { version: "phase-1-local-demo", items: [{ key: "housefolio:listings", exists: true, value: [{ id: base.id, title: base.title }] }] };
  const old = parseHouseFolioLocalDataImportJson(JSON.stringify(legacy));
  assert.equal(old.ok, true);
  applyHouseFolioLocalDataImportPayload(old.payload);
  // G4: legacy imports are backfilled with tagNo (import has no user-preferences → counter reset, so 1).
  assert.deepEqual(loadLocalListings(), [{ ...base, tagNo: 1 }]);
});

test("AI 字段白名单与备份校验拒绝非法枚举、费用、楼层及日期", () => {
  assert.deepEqual(validateIntakeFields({ ...rentalFields, calculatedCost: 10 }), rentalFields);
  for (const [key, bad] of [
    ["paymentCycle", "monthly"], ["hasElevator", true], ["orientation", "up"], ["utilityType", "industrial"],
    ["ownershipType", "owner"], ["agencyFeeMonths", -1], ["agencyFeeMonths", 6.1],
    ["serviceFeeMonthly", -1], ["propertyFeeMonthly", Infinity], ["heatingFeeAnnual", "1800"],
    ["floorInfo", "楼".repeat(41)], ["moveInDate", "2026/12/15"], ["moveInDate", "2026-02-30"],
  ]) {
    const fields = { [key]: bad };
    assert.deepEqual(validateIntakeFields(fields), {}, key);
    assert.throws(() => normalizeBackupValue("housefolio:listings", [{ id: "r1", title: "测试", ...fields }]), /数据格式无效/, key);
    const json = JSON.stringify({ "housefolio:listings": [{ id: "r1", title: "测试", ...fields }] });
    assert.equal(parseHouseFolioLocalDataImportJson(json).ok, false, key);
  }
});
