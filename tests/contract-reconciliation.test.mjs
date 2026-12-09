import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const {reconcileContractWithListing: check, reconciliationToChecklistCandidates: candidates} = load("@/lib/contract/promise-reconciliation");
test("rent, payment cycle, utilities and zero fees reconcile locally", () => {
  const listing = {rent:5200, paymentCycle:"deposit1_pay1", utilityType:"civil", propertyFeeMonthly:0};
  const compare = text => check(text, listing, null);
  assert.deepEqual(compare("每月租金 5,200 元。押1付1。水电按市政标准。物业费由甲方承担。").map(x=>x.status), Array(4).fill("matched"));
  const conflicts = compare("月租金为 5400 元。按年预付。商水商电，乙方承担物业费。");
  assert.deepEqual(conflicts.map(x=>x.status), Array(4).fill("conflict"));
  assert.match(conflicts[0].detail, /\+200/);
  assert.ok(compare("").every(x=>x.status === "unmentioned"));
  assert.equal(compare("押二付三")[1].status, "conflict");
});

test("pet ban, unwritten grace period and included fees yield private checklist questions", () => {
  const record = {verbalPromises:"可养猫；免租 7 天。可转租\n包宽带；请联系 13912345678 微信号：private_user"};
  const items = check("禁止饲养宠物。允许转租。宽带由甲方承担。", {}, record);
  assert.deepEqual(items.map(x=>x.status), ["conflict","unmentioned","matched","matched","unmentioned"]);
  const list = candidates(items);
  assert.equal(list.length,3);
  assert.ok(list.every(x=>x.source==="manual" && x.category==="manual"));
  assert.doesNotMatch(JSON.stringify(list), /13912345678|private_user/);
});
