import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { movePaletteIndex: move, filterPaletteCommands: filter, filterPaletteListings, isImeEnter } = load("@/lib/keytag/palette-query");

test("palette navigation wraps both ways, including a single option and no options", () => {
  assert.equal(move(2, 1, 3), 0);
  assert.equal(move(0, -1, 3), 2);
  assert.equal(move(0, -7, 3), 2);
  assert.equal(move(0, 1, 1), 0);
  assert.equal(move(0, 1, 0), -1);
});

test("commands match Chinese labels, keywords and case insensitive text", () => {
  const commands = [{ label: "开启防偷窥", keywords: "隐私" }, { label: "签约", keywords: "合同" }, { label: "导入清单", keywords: "CSV" }];
  assert.deepEqual(filter(commands, " "), commands);
  for (const [i, query] of ["防偷窥", "合同", "导入"].entries()) assert.deepEqual(filter(commands, query), [commands[i]]);
  assert.deepEqual(filter(commands, "csv"), [commands[2]]);
  assert.deepEqual(filter(commands, "停用"), []);
});

test("listing queries retain tag and district matching and composition does not navigate", () => {
  const rows = [{ id: "ivy", title: "松林小屋", district: "白桦区", tagNo: 7 }];
  for (const q of ["#07", "松林", "白桦"]) assert.deepEqual(filterPaletteListings(rows, q), rows);
  assert.ok(isImeEnter({ key: "Enter", isComposing: true }));
  assert.ok(isImeEnter({ key: "Enter", keyCode: 229 }));
});
