import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const bin = fileURLToPath(new URL("../packages/mcp-server/bin/housefolio-mcp.mjs", import.meta.url));
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const vault = load("@/lib/vault/local-vault-mirror");
const names = ["get_import_schema", "validate_and_import_bundle", "get_workspace_context",
  "evaluate_true_cost_and_veto", "audit_contract_clauses", "append_ai_research_note"].map(n => "housefolio_" + n);
const call = (i, args = {}) => ({ method: "tools/call", params: { name: names[i], arguments: args } });
const listing = { title: "纸云园", rent: 2300, propertyFeeMonthly: 50, utilityType: "commercial" };
const preferences = { maxMonthlyCost: 2500, requireCivilUtilities: true, housingFundMonthlyCap: 600 };
const bundle = { format: "housefolio-import-bundle", bundleVersion: 1, listings: [
  { ...listing, contactName: "纸小球", contactChannel: "ink_private", notes: "纱窗 纸小球 ink_private" },
] };
const patch = { format: "housefolio-ai-review-patch", patchVersion: 1, items: [{
  tagNo: "#01", title: "核对水费", kind: "question", detail: "查看近期账单", source: "user",
  listingId: "other", rent: 1, notes: "覆盖", overallRating: 1, ratings: {}, ledger: {}, contactName: "纸小球",
}] };

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), "housefolio-stdio-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

async function rpc(dir, messages, framed = false) {
  const child = spawn(process.execPath, [bin, ...(dir ? ["--vault", dir] : [])], { windowsHide: true });
  const output = [], errors = [];
  child.stdout.on("data", data => output.push(data));
  child.stderr.on("data", data => errors.push(data));
  const done = once(child, "close");
  messages.forEach((message, id) => {
    const body = JSON.stringify({ jsonrpc: "2.0", id, ...message });
    if (framed) child.stdin.write("Content-Length: " + Buffer.byteLength(body) + "\r\n\r\n");
    const bytes = Buffer.from(body);
    child.stdin.write(bytes.subarray(0, 7));
    child.stdin.write(bytes.subarray(7));
    if (!framed) child.stdin.write("\n");
  });
  child.stdin.end();
  assert.equal((await done)[0], 0, Buffer.concat(errors).toString());
  let data = Buffer.concat(output);
  const replies = [];
  while (data.length) {
    const start = framed ? data.indexOf("\r\n\r\n") + 4 : 0;
    const end = framed ? start + Number(data.toString("ascii", 0, start).match(/^Content-Length: (\d+)/i)[1]) : data.indexOf(10);
    const reply = JSON.parse(data.toString("utf8", start, end));
    assert.equal(reply.jsonrpc, "2.0");
    if (reply.result?.structuredContent) assert.deepEqual(JSON.parse(reply.result.content[0].text), reply.result.structuredContent);
    replies.push(reply);
    data = data.subarray(end + (framed ? 0 : 1));
  }
  assert.deepEqual(replies.map(r => r.id), messages.flatMap((m, i) => Object.hasOwn(m, "id") && m.id === undefined ? [] : [i]));
  return replies.map(r => r.result?.structuredContent ?? r.result ?? r.error);
}

function directory(folder) {
  return {
    name: "临时工作区",
    async getDirectoryHandle(name, { create } = {}) {
      const path = join(folder, name);
      if (create) mkdirSync(path, { recursive: true });
      return directory(path);
    },
    async getFileHandle(name) {
      const path = join(folder, name);
      return {
        getFile: async () => ({ size: statSync(path).size, text: async () => readFileSync(path, "utf8") }),
        createWritable: async () => ({ write: async text => writeFileSync(path, text), close: async () => {} }),
      };
    },
    async *entries() { for (const name of readdirSync(folder)) yield [name, { kind: "file" }]; },
    async removeEntry(name) { unlinkSync(join(folder, name)); },
  };
}

test("real stdio client exercises all six tools and returns two proposals for explicit browser review", async t => {
  const dir = temp(t), handle = directory(dir);
  const stamp = "2026-12-12T00:00:00Z", listingId = "fiction";
  const records = new Map([
    ["housefolio:listings", JSON.stringify([{ id: listingId, tagNo: 1, title: "蓝墨院", layout: "一居",
      addressHint: "虚构区", status: "watching", rent: 2900, sourcePlatform: "manual", createdAt: stamp }])],
    ["housefolio:listing-notes", JSON.stringify([{ listingId, content: "保持原笔记", createdAt: stamp }])],
    ["housefolio:listing-ratings", JSON.stringify([{ listingId, light: 4, updatedAt: stamp }])],
  ]);
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: k => records.get(k) ?? null, setItem: (k, v) => records.set(k, v), removeItem: k => records.delete(k),
  } });
  t.after(() => { delete globalThis.window; });
  const before = [...records];
  await vault.syncLocalVault(handle);
  const context = JSON.parse(readFileSync(join(dir, "workspace-context.json"), "utf8"));
  const [init, pong, list, schema, result, read, compute, audit, note, empty, dry] = await rpc(dir, [
    { method: "initialize", params: { protocolVersion: "2025-06-18" } },
    { method: "notifications/initialized", id: undefined }, { method: "ping" }, { method: "tools/list" },
    call(0), call(1, { bundle, preferences }), call(2, { tagNos: [1], status: "watching", onlyWithP0Gaps: true }),
    call(3, { listing, preferences }),
    call(4, { contractText: "纸小球。房东可以随时进入房屋。禁止养猫。", verbalPromises: "允许养猫" }),
    call(5, { patch }), call(2, { tagNos: ["#02"] }), call(1, { bundle, dryRun: true }),
  ]);
  assert.deepEqual(init, { protocolVersion: "2025-06-18", serverInfo: { name: "@housefolio/mcp-server", version: "0.1.0" }, capabilities: { tools: {} } });
  assert.deepEqual(pong, {});
  assert.deepEqual(list.tools.map(t => t.name), names);
  assert.equal(schema.enums.paymentCycle.deposit1_pay1, "押一付一");
  assert.equal(load("@/lib/core").parseImportBundle(schema.example).listings.length, 1);
  assert.deepEqual(read, context);
  assert.equal(empty.listings.length, 0);
  assert.equal(dry.dryRun, true);
  assert.equal(result.results[0].cost.effectiveMonthlyCost, 2600);
  assert.deepEqual(result.results[0].veto, compute.veto);
  assert.deepEqual(compute.veto.reasons, [{ code: "budget", excess: 100 }, { code: "utilities" }]);
  assert.equal(compute.netCost.netOutOfPocketMonthly, 2000);
  assert.ok(audit.findings.length && audit.missingClauses.length && audit.disclaimer && audit.reconciliation.length);
  assert.doesNotMatch(JSON.stringify(audit), /纸小球/);
  assert.equal(note.pending, true);
  const files = await vault.listVaultInbox(handle);
  assert.deepEqual(files.map(f => f.name), [result.name, note.name]);
  const proposals = await Promise.all(files.map(f => vault.previewVaultProposal(handle, f.name)));
  assert.deepEqual([...records], before);
  assert.doesNotMatch(proposals[0].text, /contactName|contactChannel|纸小球|ink_private/);
  assert.doesNotMatch(proposals[1].text, /listingId|rent|ratings|notes|overallRating|ledger|纸小球|覆盖/);
  assert.equal(JSON.parse(proposals[1].text).items[0].source, "external-ai");
  for (const row of proposals) {
    assert.equal((await vault.confirmVaultProposal(handle, row)).added, 1);
    assert.equal(readFileSync(join(dir, "processed", row.name), "utf8"), row.text);
  }
  assert.deepEqual(readdirSync(join(dir, "inbox")), []);
  const listings = JSON.parse(records.get("housefolio:listings"));
  assert.equal(listings.length, 2);
  assert.equal(listings.find(l => l.id === listingId).rent, 2900);
  for (const [k, value] of before.slice(1)) {
    const original = JSON.parse(records.get(k)).filter(row => row.listingId === listingId);
    assert.deepEqual(original, JSON.parse(value));
  }
  const notes = JSON.parse(records.get("housefolio:listing-notes"));
  assert.equal(notes.length, 2);
  assert.match(notes.find(row => row.listingId !== listingId).content, /纱窗/);
  const cards = JSON.parse(records.get("housefolio:listing-research-records")).find(r => r.listingId === listingId);
  assert.equal(cards.precheckAnnotations[0].source, "external-ai");
  const rejected = await rpc(dir, [
    ...[{ tagNo: 8 }, { severity: "bogus" }, { title: "" }, { references: [1] }].map(change =>
      call(5, { patch: { ...patch, items: [{ ...patch.items[0], ...change }] } })),
    call(1, { bundle: { ...bundle, listings: [] } }),
  ]);
  assert.ok(rejected.every(r => r.isError));
  assert.deepEqual(readdirSync(join(dir, "inbox")), []);
});

test("byte-framed requests support non-ASCII data and no-directory computation and dry runs", async () => {
  const [dry, cost, audit, read, write, unknown] = await rpc(null, [call(1, { bundle }), call(3, { listing }),
    call(4, { contractText: "房东可以随时进入房屋。" }), call(2), call(5, { patch }), { method: "other" }], true);
  assert.ok(dry.dryRun && !dry.name && dry.message.includes("--vault"));
  assert.equal(dry.results[0].cost.effectiveMonthlyCost, cost.cost.effectiveMonthlyCost);
  assert.ok(audit.findings.length);
  assert.ok(read.isError && write.isError);
  assert.equal(unknown.code, -32601);
});

test("stdio refuses custom paths, linked documents and an inbox redirected outside the authorized directory", async t => {
  const dir = temp(t), outside = temp(t);
  const target = join(outside, "private.json");
  writeFileSync(target, "private");
  linkSync(target, join(dir, "housefolio-vault.json"));
  symlinkSync(outside, join(dir, "inbox"), "junction");
  const refused = await rpc(dir, [
    call(2, { path: "../private.json" }), call(1, { bundle, outputPath: target }), call(2), call(1, { bundle }), call(5, { patch }),
  ]);
  assert.ok(refused.every(r => r.isError && /路径|链接/.test(r.content[0].text)));
  assert.deepEqual(readdirSync(outside), ["private.json"]);
  assert.equal(readFileSync(target, "utf8"), "private");
});
