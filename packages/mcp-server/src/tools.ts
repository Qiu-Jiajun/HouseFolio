import { randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { zhCN } from "@/content/zh-cn";
import {
  auditContractClauses, calculateChinaNetCost, calculateListingRealCost, evaluateListingVeto,
  parseImportBundle, redactForExternalAi, type UserDecisionPreferences,
} from "@/lib/core";
import { isTagNo, tagLabel } from "@/lib/keytag/tag-numbers";
import { listingRentalFieldValidators } from "@/types/listing";
import { PRECHECK_KINDS } from "@/types/listing-research";
import {
  isVaultProposalName, VAULT_CONTEXT, VAULT_FILE_LIMIT, VAULT_MANIFEST, type VaultContext,
} from "@/types/local-vault";

type Fields = Record<string, unknown>;
const example = { format: "housefolio-import-bundle", bundleVersion: 1, listings: [{ title: "云纸院", rent: 2400 }] };
const tagSchema = { oneOf: [{ type: "string", pattern: "^#?[0-9]{1,4}$" }, { type: "integer", minimum: 1, maximum: 9999 }] };
const objectSchema = (properties: Fields, required: string[] = []) => ({ type: "object", properties, required });
const text = { type: "string" };
const flag = { type: "boolean" };
const amount = { type: "number", minimum: 0 };
const listing = objectSchema({
  title: text, rent: amount, area: amount, commuteMinutes: amount, serviceFeeMonthly: amount,
  propertyFeeMonthly: amount, paymentCycle: text, utilityType: text, leaseMonths: amount,
});
const preferences = objectSchema({
  maxMonthlyCost: amount, maxCommuteMinutes: amount, requireCivilUtilities: flag, requireElevator: flag,
  excludeSublease: flag, housingFundMonthlyCap: amount, housingFundFullForPublicRental: flag,
  iitDeductionTier: { enum: ["none", "1500", "1100", "800"] }, iitMarginalTaxRate: { ...amount, maximum: 100 },
});
const bundleSchema = objectSchema({
  format: { const: example.format }, bundleVersion: { const: 1 }, sourceLabel: text, exportedAt: text,
  listings: { type: "array", minItems: 1, items: { ...listing, required: ["title"] } },
}, ["format", "bundleVersion", "listings"]);
const patchSchema = objectSchema({
  format: { const: "housefolio-ai-review-patch" }, patchVersion: { const: 1 }, assistantLabel: text, generatedAt: text,
  items: { type: "array", minItems: 1, items: objectSchema({
    tagNo: tagSchema, title: { ...text, maxLength: 120 }, kind: { enum: PRECHECK_KINDS },
    detail: text, severity: { enum: ["info", "warn", "risk"] }, suggestedQuestion: text,
    modelLabel: text, references: { type: "array", items: text, maxItems: 5 },
  }, ["tagNo", "title"]) },
}, ["format", "patchVersion", "items"]);

function tool(name: string, description: string, properties: Fields, required: string[] = []) {
  return { name, description, inputSchema: { ...objectSchema(properties, required), additionalProperties: false } };
}

export const tools = [
  tool("housefolio_get_import_schema", "获取用户提供的离线房源整理格式、字段释义和示例。", {}),
  tool("housefolio_validate_and_import_bundle", "校验房源并逐套试算。非试算模式只提交待审文件，须用户确认。",
    { bundle: bundleSchema, preferences, dryRun: flag }, ["bundle"]),
  tool("housefolio_get_workspace_context", "按编号、状态和优先核实项读取本地脱敏快照。",
    { tagNos: { type: "array", items: tagSchema }, status: text, onlyWithP0Gaps: flag }),
  tool("housefolio_evaluate_true_cost_and_veto", "试算实际月开销、首笔支出与底线超出原因。",
    { listing: { ...listing, required: ["rent"] }, preferences }, ["listing"]),
  tool("housefolio_audit_contract_clauses", "本机核对合同风险、缺项和口头承诺，返回脱敏摘录。",
    { contractText: text, listing, verbalPromises: text }, ["contractText"]),
  tool("housefolio_append_ai_research_note", "按房源编号提交待审排查卡。用户预览并确认后才会追加。",
    { patch: patchSchema }, ["patch"]),
];

export class ToolError extends Error {}
function requireValue(ok: unknown, message = "请检查工具参数和文件格式。"): asserts ok {
  if (!ok) throw new ToolError(message);
}
function fields(value: unknown): Fields {
  requireValue(value && typeof value === "object" && !Array.isArray(value));
  return value as Fields;
}
function tagNo(value: unknown) {
  const no = typeof value === "string" && /^#?\d{1,4}$/.test(value) ? Number(value.replace("#", "")) : value;
  requireValue(isTagNo(no), "房源编号无效。");
  return "#" + tagLabel(no);
}

const connect = "请用 --vault 指定已授权的本地工作区目录。";
const jail = "拒绝访问工作区范围以外的路径或链接。";
function directory(vault?: string) {
  requireValue(vault, connect);
  const root = realpathSync(vault);
  requireValue(lstatSync(root).isDirectory(), jail);
  return root;
}

// Only the two fixed documents and the inbox directory can be resolved.
// Reject links (including dangling ones), junctions and multiply linked files.
function child(root: string, name: typeof VAULT_CONTEXT | typeof VAULT_MANIFEST | "inbox") {
  const path = join(root, name);
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return;
  requireValue(!stat.isSymbolicLink() && relative(root, realpathSync(path)) === name, jail);
  requireValue(name === "inbox" ? stat.isDirectory() : stat.isFile() && stat.nlink === 1, jail);
  return path;
}

function readContext(root: string): VaultContext {
  const manifestPath = child(root, VAULT_MANIFEST);
  requireValue(manifestPath, "请先在设置里同步工作区。");
  const manifest = fields(JSON.parse(readFileSync(manifestPath, "utf8")));
  requireValue(manifest.format === "housefolio-local-vault" && manifest.vaultVersion === 1 &&
    typeof manifest.syncedAt === "string" && Number.isFinite(Date.parse(manifest.syncedAt)) &&
    Number.isInteger(manifest.listingCount) && Number.isInteger(manifest.omittedCount) &&
    Number.isInteger(manifest.redactionHits) && typeof manifest.privacyNotice === "string");
  const path = child(root, VAULT_CONTEXT);
  requireValue(path);
  const context = fields(JSON.parse(readFileSync(path, "utf8"), (key, value) => {
    requireValue(!["contactName", "contactPhoneOrWechat", "contactChannel", "roommateProfile", "contractText", "photos"].includes(key));
    return value;
  }));
  requireValue(context.format === "housefolio-ai-context" && context.contextVersion === 1 &&
    context.syncedAt === manifest.syncedAt && Array.isArray(context.listings) &&
    context.listings.length === manifest.listingCount, "快照不完整，请重新同步工作区。");
  const listings = context.listings.map(({ factSheet, fieldEvidence, unverifiedGaps }) => {
    requireValue(tagNo(factSheet.tagNo) === factSheet.tagNo && typeof fieldEvidence.status === "string" &&
      Array.isArray(unverifiedGaps));
    return { factSheet, fieldEvidence, unverifiedGaps };
  });
  return { format: context.format, contextVersion: 1, syncedAt: manifest.syncedAt, listings };
}

function propose(root: string, kind: "bundle" | "patch", payload: object) {
  const data = JSON.stringify(payload, null, 2);
  requireValue(Buffer.byteLength(data) <= VAULT_FILE_LIMIT, "请拆成每份不超过 5 MiB 的提案。");
  if (!child(root, "inbox")) mkdirSync(join(root, "inbox"));
  const inbox = child(root, "inbox");
  const name = kind + "-" + Date.now() + "-" + randomUUID() + ".json";
  requireValue(inbox && isVaultProposalName(name), jail);
  writeFileSync(join(inbox, name), data, { flag: "wx", mode: 0o600 });
  return { name, pending: true, message: "请在设置页刷新待审列表，预览并确认。" };
}

function secretsOf(rows: Fields[]) {
  return rows.flatMap(row => [row.contactName, row.contactChannel, row.contactPhoneOrWechat,
    row.roommateProfile, row.contractText]).filter((v): v is string => typeof v === "string" && !!v.trim());
}

function reviewPatch(input: unknown, root: string) {
  const patch = fields(input);
  requireValue(patch.format === "housefolio-ai-review-patch" && patch.patchVersion === 1 &&
    Array.isArray(patch.items) && patch.items.length);
  const rows = patch.items.map(fields);
  const secrets = secretsOf([patch, ...rows]);
  function clean(value: unknown, limit: number) {
    if (value === undefined) return;
    requireValue(typeof value === "string" && value.trim().length <= limit);
    return redactForExternalAi(value, secrets).text.trim() || undefined;
  }
  const allowed = child(root, VAULT_CONTEXT)
    ? new Set(readContext(root).listings.map(row => row.factSheet.tagNo)) : undefined;
  const items = rows.map(item => {
    const tag = tagNo(item.tagNo);
    requireValue(!allowed || allowed.has(tag), "请核对当前工作区的房源编号。");
    const title = clean(item.title, 120);
    requireValue(title && (item.kind === undefined || PRECHECK_KINDS.some(k => k === item.kind)));
    requireValue(item.severity === undefined || ["info", "warn", "risk"].some(s => s === item.severity));
    requireValue(item.references === undefined || (Array.isArray(item.references) && item.references.length <= 5));
    const references = item.references?.map((value: unknown) => {
      const ref = clean(value, 200);
      requireValue(ref);
      return ref;
    });
    return { tagNo: tag, title, kind: item.kind, severity: item.severity, source: "external-ai",
      detail: clean(item.detail, 600), suggestedQuestion: clean(item.suggestedQuestion, 140),
      modelLabel: clean(item.modelLabel, 60), references };
  });
  requireValue(patch.generatedAt === undefined || (typeof patch.generatedAt === "string" && Number.isFinite(Date.parse(patch.generatedAt))));
  const generatedAt = new Date(patch.generatedAt ?? Date.now()).toISOString();
  return { format: patch.format, patchVersion: 1, assistantLabel: clean(patch.assistantLabel, 60), generatedAt, items };
}

function readPreferences(input: unknown): UserDecisionPreferences {
  const values = fields(input ?? {});
  for (const [key, value] of Object.entries(values)) {
    const rule = preferences.properties[key];
    requireValue(Object.hasOwn(preferences.properties, key), "请检查试算偏好字段。");
    if (rule === flag) requireValue(typeof value === "boolean");
    else if (key === "iitDeductionTier") requireValue(["none", "1500", "1100", "800"].some(t => t === value));
    else requireValue(typeof value === "number" && Number.isFinite(value) && value >= 0 &&
      (key !== "iitMarginalTaxRate" || value <= 100));
  }
  return values;
}

const units = { money: "元", monthly: "元/月", rentPerSqmMonthly: "元/平方米/月", commute: "分钟", lease: "月" };

function importProposal(args: Fields, vault?: string) {
  const input = fields(args.bundle);
  const parsed = parseImportBundle(input, new Date().toISOString());
  requireValue(Array.isArray(input.listings) && (args.dryRun === undefined || typeof args.dryRun === "boolean"));
  const prefs = readPreferences(args.preferences);
  const results = parsed.listings.map((row, index) => ({
    index, cost: calculateListingRealCost(row) ?? null, veto: evaluateListingVeto(row, prefs),
  }));
  const summary = { count: results.length, units, results };
  if (!vault || args.dryRun) return { ...summary, dryRun: true, message: vault ? "仅试算，未写入。" : connect };
  // The parser projected the allowed bundle fields. Drop private channels and
  // attachments, including secrets repeated in free text, before creating a file.
  const secrets = secretsOf([input, ...input.listings.map(fields)]);
  const payload = JSON.parse(JSON.stringify(parsed, (key, value) => {
    if (["contactName", "contactPhoneOrWechat", "photos", "sourceUrl", "sourcePlatform"].includes(key)) return;
    if (typeof value !== "string" || key === "format") return value;
    if (["createdAt", "exportedAt", "measuredAt"].includes(key)) return new Date(value).toISOString();
    return redactForExternalAi(value, secrets).text;
  }));
  parseImportBundle(payload);
  return { ...summary, dryRun: false, ...propose(directory(vault), "bundle", payload) };
}

function parseListing(value: unknown) {
  const row = fields(value);
  return parseImportBundle([{ ...row, title: "试算" }]).listings[0];
}

export function callTool(name: string, args: Fields, vault?: string) {
  const spec = tools.find(t => t.name === name)?.inputSchema;
  requireValue(spec && Object.keys(args).every(k => Object.hasOwn(spec.properties, k)) &&
    spec.required.every(k => Object.hasOwn(args, k)), "只接受工具声明的参数，不接受自定义路径。");
  switch (name) {
    case "housefolio_get_import_schema":
      return {
        format: example.format, bundleVersion: 1, schema: bundleSchema, example, units,
        fields: ["title", "rent", "area", "layout", "district", "addressHint", "rentalType", "sourceLabel", "externalId",
          "commuteMinutes", "externalCommute", "surroundingNotes", "verbalPromises", "notes", "precheckAnnotations",
          ...Object.keys(listingRentalFieldValidators)],
        enums: { rentalType: { entire: "整租", shared: "合租" }, ...zhCN.rentalTerms.options },
        rules: ["仅离线整理用户主动提供且有权使用的资料。", "每套填写标题，租金和面积如有须为正数，未知字段留空。",
          "不要提供个人信息、精确门牌、原始合同、链接或照片。所有提案均由用户预览确认。"],
      };
    case "housefolio_validate_and_import_bundle": return importProposal(args, vault);
    case "housefolio_get_workspace_context": {
      requireValue(args.tagNos === undefined || Array.isArray(args.tagNos));
      requireValue(args.status === undefined || typeof args.status === "string");
      requireValue(args.onlyWithP0Gaps === undefined || typeof args.onlyWithP0Gaps === "boolean");
      const tags = args.tagNos && new Set(args.tagNos.map(tagNo));
      const context = readContext(directory(vault));
      const listings = context.listings.filter(row => (!tags || tags.has(row.factSheet.tagNo)) &&
        (args.status === undefined || row.fieldEvidence.status === args.status) &&
        (!args.onlyWithP0Gaps || row.unverifiedGaps.some(g => g.severity === "P0")));
      return { ...context, listings };
    }
    case "housefolio_evaluate_true_cost_and_veto": {
      const listing = parseListing(args.listing);
      const prefs = readPreferences(args.preferences);
      const cost = calculateListingRealCost(listing);
      requireValue(cost, "请填写正数月租。");
      return { units, cost, netCost: calculateChinaNetCost(listing, prefs), veto: evaluateListingVeto(listing, prefs) };
    }
    case "housefolio_audit_contract_clauses":
      requireValue(typeof args.contractText === "string" && args.contractText.trim() &&
        (args.verbalPromises === undefined || typeof args.verbalPromises === "string"));
      return auditContractClauses({ contractText: args.contractText, verbalPromises: args.verbalPromises,
        listing: args.listing === undefined ? undefined : parseListing(args.listing) });
    case "housefolio_append_ai_research_note": {
      const root = directory(vault);
      const patch = reviewPatch(args.patch, root);
      return { count: patch.items.length, ...propose(root, "patch", patch) };
    }
    default: throw new ToolError("未知工具。");
  }
}
