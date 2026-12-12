import { spawnSync } from "node:child_process";
import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const core = load("@/lib/core");

const { COMMUNITY_CONTRACT_RULE_IDS: ids } = load("@/data/packs/contract-rules");
const { contractRiskRules, getContractRuleMeta, isKnownContractRiskId } = load("@/lib/contract/risk-rules");
const { segmentContractClauses } = load("@/lib/contract/clause-segmentation");
const { matchContractRisks } = load("@/lib/contract/risk-matcher");
const packs = core.COMMUNITY_CONTRACT_RULE_PACKS;
const contractText = packs.map(rule => rule.positiveExamples[0]).join("\n\n");

test("every registered community rule matches its examples through the real matcher", () => {
  const dir = new URL("../src/data/packs/contract-rules/", import.meta.url);
  const files = fs.readdirSync(dir).filter(file => file.endsWith(".json"));
  assert.deepEqual(files.sort(), ids.map(id => id + ".json").sort());
  assert.equal(new Set(ids).size, packs.length);
  assert.equal(contractRiskRules.length, 19 + ids.length);
  for (const file of files) {
    const rule = core.validateContractRulePack(JSON.parse(fs.readFileSync(new URL(file, dir), "utf8")));
    assert.equal(rule.id + ".json", file);
    assert.deepEqual(rule, packs.find(entry => entry.id === rule.id));
    assert.ok(isKnownContractRiskId(rule.id));
    assert.equal(getContractRuleMeta(rule.id).source, "community");
    for (const [examples, expected] of [[rule.positiveExamples, true], [rule.negativeExamples, false]]) {
      for (const sentence of examples) {
        const result = matchContractRisks(segmentContractClauses(sentence));
        assert.equal(result.some(f => f.riskId === rule.id), expected, rule.id + " " + sentence);
      }
    }
  }
});

test("invalid matchers, categorical claims and unknown references cannot be registered", () => {
  for (const pattern of ["", "x".repeat(401), "(a+)+$", "((a*)b){2}", "(x)\\1", "(?<=x)y", "(?<!a)b", "["]) {
    assert.throws(() => core.assertSafeRegexPattern(pattern));
  }
  assert.throws(() => core.assertSafeRegexPattern("a", "g"));
  core.assertSafeRegexPattern("a", "i");
  for (const change of [{ title: "合同" + "无效" }, { legalBasisIds: ["other"] }, { id: "new" },
    { positiveExamples: ["一条"] }, { negativeExamples: [] }, { priority: "none" }, { category: "" }]) {
    assert.throws(() => core.validateContractRulePack({ ...packs[0], ...change }));
  }
});

test("community metadata reaches the route guard, the pure audit and real stdio", () => {
  const clauses = segmentContractClauses(contractText);
  const findings = matchContractRisks(clauses);
  const { resolveLegalBasisForFindings } = load("@/lib/contract/legal-basis-resolver");
  const model = load("@/lib/contract/review-model").buildContractReviewModel({
    clauses, findings, resolvedLegalBasisEntries: resolveLegalBasisForFindings(findings),
  });
  const input = load("@/lib/contract/ai-safe-input").buildContractReviewFullRedactedAiInput(model);
  const guard = load("@/lib/contract/ai-safe-input-route-guard").parseAndSanitizeContractReviewFullRedactedAiInput;
  const signals = guard(input).ruleSignals;
  const audit = core.auditContractClauses({ contractText });
  const request = { jsonrpc: "2.0", id: 1, method: "tools/call", params: {
    name: "housefolio_audit_contract_clauses", arguments: { contractText },
  } };
  const child = spawnSync(process.execPath, ["packages/mcp-server/bin/housefolio-mcp.mjs"], {
    input: JSON.stringify(request) + "\n", encoding: "utf8", windowsHide: true,
  });
  assert.equal(child.status, 0, child.stderr);
  const reply = JSON.parse(child.stdout).result.structuredContent;
  for (const { id, title } of packs) {
    assert.ok(signals.some(s => s.riskId === id));
    assert.ok(audit.findings.some(f => f.riskId === id && f.title === title));
    assert.ok(reply.findings.some(f => f.riskId === id && f.title === title));
  }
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

test("community findings survive backup and restore without exporting clause excerpts to the decision brief", async t => {
  setup(t);
  const reviews = load("@/lib/local-store/listing-contract-reviews");
  const local = load("@/lib/privacy/local-data");
  const imports = load("@/lib/privacy/local-data-import");
  const archive = load("@/lib/privacy/full-archive");
  const sync = load("@/lib/sync/e2ee-crypto");
  const clauses = segmentContractClauses(contractText);
  const findings = matchContractRisks(clauses);
  const row = reviews.saveListingContractReview({ listingId: "fiction", reviewedAt: "2026-12-12T01:00:00Z",
    clauseCount: clauses.length, highCount: 0, mediumCount: findings.length, lowCount: 0, findings,
    missingClauseIds: [], reconciliationSummary: [] });
  assert.throws(() => reviews.normalizeContractReviews([{ ...row, findings: [{ ...findings[0], riskId: "not_a_rule" }] }]));
  const json = JSON.stringify(local.getLocalHouseFolioDataSnapshot());
  const zip = await archive.buildFullHouseFolioArchiveBytes();
  const key = sync.generateSyncSecret();
  const decrypted = await sync.decryptArchiveBytes(await sync.encryptArchiveBytes(zip, key), key);
  const copies = [imports.parseHouseFolioLocalDataImportJson(json),
    await archive.parseFullHouseFolioArchive(zip), await archive.parseFullHouseFolioArchive(decrypted)];
  for (const { payload } of copies) {
    reviews.clearListingContractReviews();
    imports.applyHouseFolioLocalDataImportPayload(payload);
    assert.deepEqual(reviews.getListingContractReview("fiction"), row);
  }
  const brief = await load("@/lib/ai/decision-context-export").buildAiDecisionBrief(["fiction"]);
  assert.ok(brief.jsonText.includes('"mediumCount": ' + findings.length));
  for (const f of findings) assert.ok(!brief.jsonText.includes(f.matchedPhrases[0]));
});
