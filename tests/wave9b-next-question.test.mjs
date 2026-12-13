import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { pickNextQuestion } = load("@/lib/evidence/next-question");
const listing = { id: "birch", rent: 3200, paymentCycle: "deposit1_pay3", serviceFeeMonthly: 100, miscUpfrontFees: 600 };
const gaps = ["area", "totalMonthlyFees"].map(id => ({ id, title: id }));
const viewing = { verbalPromises: "会更换门锁" };
const conflict = { topic: "押金退还", status: "conflict" };

test("contract conflicts take precedence and repeated topics do not inflate the count", () => {
  const review = { highCount: 0, reconciliationSummary: [conflict, conflict] };
  const top = pickNextQuestion({ listing, gaps: [...gaps, { id: "contractRisk" }], review, viewing });
  assert.equal(top.priority, "conflict");
  assert.match(top.question, /押金退还/);
  assert.equal(top.totalCount, 3);
});

test("a high risk clause supplies a concrete question without a promise conflict", () => {
  const review = { highCount: 1, reconciliationSummary: [], findings: [{ riskId: "landlord_entry_without_notice", priority: "high" }] };
  const top = pickNextQuestion({ listing, gaps, review });
  assert.equal(top.priority, "conflict");
  assert.equal(top.id, "landlord_entry_without_notice");
});

test("fees outrank promises and include recorded upfront charges once", () => {
  const top = pickNextQuestion({ listing, gaps: [...gaps, ...gaps], viewing });
  assert.equal(top.priority, "p0");
  assert.match(top.question, /¥13,700/);
  assert.equal(top.totalCount, 3);
  assert.doesNotMatch(pickNextQuestion({ listing: { rent: 3200 }, gaps }).question, /¥/);
});

test("an unaudited promise outranks a space question until contract review", () => {
  const input = { listing, viewing, gaps: gaps.slice(0, 1) };
  assert.equal(pickNextQuestion(input).priority, "promise");
  assert.equal(pickNextQuestion({ ...input, review: { highCount: 0, reconciliationSummary: [] } }).priority, "p1");
});

test("no question is invented without an outstanding item", () => {
  assert.equal(pickNextQuestion({ listing, gaps: [], viewing: { verbalPromises: " " } }), null);
});
