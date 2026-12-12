import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import ts from "typescript";
import { createJiti } from "jiti";

const src = fileURLToPath(new URL("../src", import.meta.url));
const load = createJiti(import.meta.url, { alias: { "@": src } });

test("the entire core graph, including types and re-exports, stays independent of UI and storage", () => {
  const seen = new Set();
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const relative = path.relative(src, file).replaceAll("\\", "/");
    assert.doesNotMatch(relative, /^(?:\.\.\/|components\/|lib\/(?:storage|local-store)\/)/);
    if (file.endsWith(".json")) {
      assert.match(relative, /^data\/packs\//);
      return;
    }
    const tree = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    function examine(node) {
      if (ts.isIdentifier(node)) assert.doesNotMatch(node.text, /^(?:window|document|localStorage|indexedDB|IndexedDB|HTMLElement|DataTransfer)$/);
      let spec;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) spec = node.moduleSpecifier;
      if (ts.isImportTypeNode(node)) spec = node.argument.literal;
      if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText(tree) === "require")) spec = node.arguments[0];
      if (spec) {
        assert.ok(ts.isStringLiteral(spec), relative);
        const name = spec.text;
        assert.match(name, /^(?:@\/|\.{1,2}\/)/, relative + " -> " + name);
        const resolved = ts.resolveModuleName(name, file, {
          moduleResolution: ts.ModuleResolutionKind.Bundler, resolveJsonModule: true, baseUrl: src.replaceAll("\\", "/"), paths: { "@/*": ["*"] },
        }, ts.sys).resolvedModule;
        assert.ok(resolved, relative + " -> " + name);
        visit(resolved.resolvedFileName);
      }
      ts.forEachChild(node, examine);
    }
    examine(tree);
  }
  visit(path.join(src, "lib/core/index.ts"));
  assert.ok(seen.size > 10);
});

test("all shared calculations run without browser globals", () => {
  assert.equal(typeof window, "undefined");
  const core = load("@/lib/core");
  const { listings: [listing] } = core.parseImportBundle([{ title: "山岚院", rent: 2300, area: 20, propertyFeeMonthly: 30 }]);
  assert.equal(core.calculateListingRealCost(listing).effectiveMonthlyCost, 2330);
  assert.equal(core.calculateChinaNetCost(listing, { housingFundMonthlyCap: 500 }).netOutOfPocketMonthly, 1830);
  const commute = core.aggregateCommute([{ mode: "transit", durationMinutes: 36, walkingDistanceMeters: 450 }], []);
  assert.equal(core.getAggregatedTransitDetails(commute).walkingDistanceMeters, 450);
  assert.deepEqual(core.evaluateListingVeto(listing, { maxCommuteMinutes: 30 }, commute).reasons, [{ code: "commute", excess: 6 }]);
  const evidence = core.deriveFieldEvidence(listing);
  assert.equal(evidence.length, 8);
  assert.ok(core.detectUnverifiedGaps({ listing, evidence }).some(g => g.severity === "P0"));
  assert.equal(core.redactForExternalAi("6号楼1单元701室").hitCount, 1);
});

test("contract audit gives only sanitized excerpts, local risk evidence, omissions and promise conflicts", () => {
  const core = load("@/lib/core");
  const input = { contractText: "第一条 联系人：纸小圆。房东可以随时进入房屋。每月租金2500元。禁止养猫。\n第二条 水费另加价。",
    listing: { rent: 2300 }, verbalPromises: "允许养猫；联系 test@example.invalid" };
  const result = core.auditContractClauses(input);
  assert.deepEqual(result, core.auditContractClauses(input));
  assert.equal(result.counts.clauseCount, 2);
  assert.ok(result.findings.some(f => f.priority === "high" && f.excerpts.length));
  assert.ok(result.legalBasisEntries.length && result.missingClauses.length);
  assert.equal(result.reconciliation.filter(i => i.status === "conflict").length, 2);
  assert.match(result.disclaimer, /不替代律师/);
  assert.doesNotMatch(JSON.stringify(result), /纸小圆|test@example|第一条 联系人/);
});
