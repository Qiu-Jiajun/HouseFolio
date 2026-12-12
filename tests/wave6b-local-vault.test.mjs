import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const vault = load("@/lib/vault/local-vault-mirror");
const { buildAiDecisionBrief } = load("@/lib/ai/decision-context-export");
const { HOUSEFOLIO_LOCAL_STORAGE_KEYS } = load("@/lib/privacy/local-data");
const photos = load("@/lib/storage/photos");
const stamp = "2026-12-12T00:00:00Z";
const listingId = "fake1";
const patch = JSON.stringify([{ tagNo: "#01", title: "核实总表", rent: 1, overallRating: 1, notes: "覆盖" }]);
const bundle = JSON.stringify([{ title: "云果院", rent: 2100, area: 50 }]);

class Directory {
  name = "memory-only";
  dirs = new Map();
  files = new Map();
  async getDirectoryHandle(name, { create } = {}) {
    if (create && !this.dirs.has(name)) this.dirs.set(name, new Directory());
    if (!this.dirs.has(name)) throw Error("missing");
    return this.dirs.get(name);
  }
  async getFileHandle(name, { create } = {}) {
    if (!create && !this.files.has(name)) throw Error("missing");
    return {
      getFile: async () => ({ size: Buffer.byteLength(this.files.get(name)), text: async () => this.files.get(name) }),
      createWritable: async () => ({ write: async text => this.files.set(name, text), close: async () => {} }),
    };
  }
  async *entries() {
    for (const [name] of this.files) yield [name, { kind: "file" }];
    for (const [name] of this.dirs) yield [name, { kind: "directory" }];
  }
  async removeEntry(name) { this.files.delete(name); }
}

function fixture(t) {
  const root = new Directory();
  const db = new Map();
  const put = (key, value) => db.set("housefolio:" + key, JSON.stringify(value));
  const poison = "纱窗待修 纸小圆 moon_handle 微信号:orchid_demo +86 199-0000-0000 9栋2单元903室 00000000000000000X 0000 0000 0000 0000 test@example.invalid 仅室友可见";
  put("listings", Array.from({ length: 42 }, (_, i) => ({
    id: "fake" + (i + 1), tagNo: i + 1, createdAt: stamp, title: "虚构" + i, area: 30, rent: 2600, district: "示例区",
    addressHint: "9栋2单元903室", layout: "一居", status: i === 41 ? "rejected" : "watching", sourcePlatform: "manual",
  })));
  put("listing-notes", [{ listingId, createdAt: stamp, content: poison }]);
  put("listing-ratings", [{ listingId, light: 4, updatedAt: stamp }]);
  put("listing-viewing-records", [{ listingId, contactName: "纸小圆", contactChannel: "moon_handle",
    sharedHousingChecks: { roommateProfile: "仅室友可见" }, verbalPromises: poison, updatedAt: stamp }]);
  put("listing-contract-reviews", [{ listingId, clauseCount: 1, reviewedAt: stamp, highCount: 1, mediumCount: 0, lowCount: 0,
    findings: [{ priority: "high", riskId: "rent_financing", clauseIndex: 0, matchedPhrases: ["私密合同句子"] }],
    missingClauseIds: [], reconciliationSummary: [] }]);
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: k => db.get(k) ?? null, setItem: (k, v) => db.set(k, v), removeItem: k => db.delete(k),
  } });
  t.mock.method(photos, "getListingPhotos", async () => [{ data: "data:image/png;base64,private" }]);
  return { root, db };
}

test("picker capability is optional and directory handles never enter backups", async t => {
  delete globalThis.window;
  assert.equal(vault.isLocalVaultSupported(), false);
  const { root, db } = fixture(t);
  await assert.rejects(vault.pickLocalVault());
  window.showDirectoryPicker = async ({ mode }) => { assert.equal(mode, "readwrite"); return root; };
  const before = [...db];
  assert.equal(vault.isLocalVaultSupported(), true);
  assert.equal(await vault.pickLocalVault(), root);
  assert.deepEqual([...db], before);
  assert.ok(!HOUSEFOLIO_LOCAL_STORAGE_KEYS.some(({ key }) => key.includes("vault")));
});

test("only redacted active context reaches disk, with independent 10, 40 and all-home limits", async t => {
  const { root, db } = fixture(t);
  const before = [...db];
  const brief = await buildAiDecisionBrief(Array.from({ length: 42 }, (_, i) => "fake" + (i + 1)));
  assert.equal(brief.context.listings.length, 10);
  const limited = await vault.syncLocalVault(root, { limit: 40 });
  assert.deepEqual([limited.listingCount, limited.omittedCount], [40, 1]);
  const manifest = await vault.syncLocalVault(root);
  assert.equal(manifest.listingCount, 41);
  assert.ok(manifest.redactionHits >= 9);
  assert.deepEqual([...root.files.keys()].sort(), ["housefolio-vault.json", "workspace-context.json"]);
  assert.deepEqual(JSON.parse(root.files.get("housefolio-vault.json")), manifest);
  const context = JSON.parse(root.files.get("workspace-context.json"));
  assert.equal(context.syncedAt, manifest.syncedAt);
  assert.equal(context.listings.length, 41);
  assert.deepEqual(Object.keys(context.listings[0]), ["factSheet", "fieldEvidence", "unverifiedGaps"]);
  assert.equal(context.listings[0].factSheet.photoCount, 1);
  assert.match(context.listings[0].fieldEvidence.notes[0], /纱窗待修/);
  for (const text of root.files.values()) {
    assert.doesNotMatch(text, /contactName|contactChannel|roommateProfile|纸小圆|moon_handle|orchid_demo|199-0000|903室|9栋|00000000|0000 0000|test@example|仅室友可见|base64|私密合同句子|memory-only/);
  }
  assert.deepEqual([...db], before);
});

test("names and byte limits are enforced before reading proposals", async t => {
  const { root } = fixture(t);
  const inbox = await root.getDirectoryHandle("inbox", { create: true });
  const bad = ["../patch-x.json", "C:/bundle-x.json", "patch-a\\b.json", "extra/patch-x.json", "bundle-..json", "x.json", "bundle-a.txt"];
  for (const name of bad) {
    inbox.files.set(name, bundle);
    await assert.rejects(vault.previewVaultProposal(root, name));
    await assert.rejects(vault.ignoreVaultProposal(root, name));
  }
  await inbox.getDirectoryHandle("bundle-sub.json", { create: true });
  inbox.files.set("patch-big.json", "字".repeat(1800000));
  assert.deepEqual((await vault.listVaultInbox(root)).map(i => i.name), ["patch-big.json"]);
  await assert.rejects(vault.previewVaultProposal(root, "patch-big.json"), /5 MiB/);
});

test("listing, preview and ignore do not write records; confirmation checks for changed files and archives exactly once", async t => {
  const { root, db } = fixture(t);
  const inbox = await root.getDirectoryHandle("inbox", { create: true });
  const before = [...db];
  inbox.files.set("bundle-first.json", bundle);
  inbox.files.set("patch-first.json", patch);
  inbox.files.set("patch-ignore.json", patch);
  assert.equal((await vault.listVaultInbox(root)).length, 3);
  const first = await vault.previewVaultProposal(root, "bundle-first.json");
  assert.equal(first.rows[0].action, "new");
  const second = await vault.previewVaultProposal(root, "patch-first.json");
  assert.equal(second.rows[0].status, "ready");
  await vault.ignoreVaultProposal(root, "patch-ignore.json");
  inbox.files.set(first.name, patch);
  await assert.rejects(vault.confirmVaultProposal(root, first));
  assert.deepEqual([...db], before);
  inbox.files.set(first.name, bundle);
  assert.equal((await vault.confirmVaultProposal(root, first)).added, 1);
  assert.equal((await vault.confirmVaultProposal(root, second)).added, 1);
  const listings = JSON.parse(db.get("housefolio:listings"));
  assert.equal(listings.length, 43);
  assert.equal(listings.find(x => x.id === listingId).rent, 2600);
  for (const [k, v] of before) if (k !== "housefolio:listings") assert.equal(db.get(k), v);
  assert.equal(JSON.parse(db.get("housefolio:listing-research-records")).find(r => r.listingId === listingId)
    .precheckAnnotations[0].source, "external-ai");
  assert.equal(inbox.files.size, 0);
  const processed = await root.getDirectoryHandle("processed");
  assert.deepEqual([...processed.files.values()], [patch, bundle, patch]);
  await assert.rejects(vault.confirmVaultProposal(root, second));
});
