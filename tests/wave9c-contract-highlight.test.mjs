import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { splitHighlightedRuns, locatePromiseClauseIndex } = load("@/lib/contract/clause-highlight");

test("literal metacharacters, spaces, duplicates and overlapping phrases preserve the exact text", () => {
  const text = "  押金不退\n()[]$*+ \\  押金 <script>\n";
  const runs = splitHighlightedRuns(text, ["押金", "押金不退", "", " ", "押金", "()[]$*+", "\\"]);
  assert.equal(runs.map(run => run.text).join(""), text);
  assert.deepEqual(runs.filter(run => run.highlighted).map(run => run.text), ["押金不退", "()[]$*+", "\\", "押金"]);
  assert.deepEqual(splitHighlightedRuns(text, []), [{ text, highlighted: false }]);
});

test("promises follow topic and detail without inventing a location", () => {
  const clauses = ["月租金为3000元", "押金一个月", "退租当日退还押金", "电器维修由甲方负责"].map((text, i) =>
    ({ id: String(i), title: "条款", text }));
  assert.equal(locatePromiseClauseIndex(clauses, "押金"), 1);
  assert.equal(locatePromiseClauseIndex(clauses, "押金", "退租当日退还押金"), 2);
  assert.equal(locatePromiseClauseIndex(clauses, "维修责任"), 3);
  assert.equal(locatePromiseClauseIndex(clauses, "备案"), null);
  assert.equal(locatePromiseClauseIndex([], "提前退租"), null);
});
