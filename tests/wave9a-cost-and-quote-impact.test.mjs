import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { computeQuoteImpact, detectBudgetBasisDivergence } = load("@/lib/algorithm/quote-impact");
const { rentDisplay } = load("@/lib/keytag/rent-display");
const before = { rent: 3200, serviceFeeMonthly: 100, area: 32, utilityType: "commercial",
  paymentCycle: "deposit1_pay3", miscUpfrontFees: 600 };

test("a rent drop can reverse when the monthly service fee increases", () => {
  assert.deepEqual(computeQuoteImpact(before, { ...before, rent: 3100, serviceFeeMonthly: 350 }), {
    rentDelta: -100, effectiveMonthlyDelta: 150, netMonthlyDelta: 150, fullInitialCashflowDelta: 350,
    isReversal: true, hasMeaningfulChange: true,
  });
});

test("a straight rent cut reduces both estimates under the same preferences", () => {
  const impact = computeQuoteImpact(before, { ...before, rent: 3000 }, { housingFundMonthlyCap: 500 });
  assert.equal(impact.isReversal, false);
  assert.equal(impact.netMonthlyDelta, -200);
  assert.equal(impact.effectiveMonthlyDelta, -200);
});

test("unchanged values stay quiet and losing a calculable upfront cost never implies zero", () => {
  assert.equal(computeQuoteImpact(before, { ...before }).hasMeaningfulChange, false);
  const result = computeQuoteImpact(before, { ...before, paymentCycle: undefined });
  assert.equal(result.hasMeaningfulChange, true);
  assert.equal(result.fullInitialCashflowDelta, undefined);
  assert.equal(computeQuoteImpact({}, before).hasMeaningfulChange, true);
});

test("budget notice requires two available estimates on opposite sides of the cap", () => {
  const prefs = { maxMonthlyCost: 3500 };
  assert.deepEqual(detectBudgetBasisDivergence(before, prefs), { ...prefs, effectiveMonthlyCost: 3550,
    netOutOfPocketMonthly: 3478, baseExceeds: true });
  assert.equal(detectBudgetBasisDivergence({ ...before, area: 90 }, { maxMonthlyCost: 3550 }).baseExceeds, false);
  assert.equal(detectBudgetBasisDivergence(before, { maxMonthlyCost: 3550 }), undefined);
  assert.equal(detectBudgetBasisDivergence(before), undefined);
  assert.equal(detectBudgetBasisDivergence({}, prefs), undefined);
});

test("card upfront includes recorded misc fees only when payment terms are known", () => {
  assert.equal(rentDisplay(before).firstPayment, 13700);
  assert.equal(rentDisplay({ ...before, paymentCycle: undefined }).firstPayment, undefined);
  assert.equal(rentDisplay({ ...before, paymentCycle: "other" }).firstPayment, undefined);
});
