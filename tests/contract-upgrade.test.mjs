import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { segmentContractClauses } = load("@/lib/contract/clause-segmentation");
const { matchContractRisks } = load("@/lib/contract/risk-matcher");
const { contractRiskRules } = load("@/lib/contract/risk-rules");
const { findMissingClauses, ownershipChecks, checklistMarkdown } = load("@/lib/contract/missing-clauses");
const store = load("@/lib/local-store/listing-contract-checklists");

test("十九类条款信号逐条对应，尾附协商不覆盖已命中分句，示范约定保留", () => {
  const cases = {
    policy_clearance_no_compensation: "如遇政策清退或拆迁，甲方不予任何补偿。",
    landlord_entry_without_notice: "出租人可不经乙方同意进入房间。",
    excessive_late_fee_or_auto_termination: "逾期一日按日5%收滞纳金并立即断电清退，未尽事宜双方协商。",
    unclear_deposit_deduction: "退租时由甲方视情况扣除押金。",
    excessive_early_termination_penalty: "提前退租将没收全部剩余租金。",
    repair_responsibility_shifted_to_tenant: "全部维修费用由乙方承担，包括自然损耗。",
    sublease_authority: "二房东出租且没有书面转租授权。",
    ownership_encumbrance: "房屋已抵押，出租人无法提供产权证。",
    rent_financing: "承租人必须办理租金贷。",
    utility_markup: "使用商水商电，电费按账单上浮20%。",
    exit_fees: "退租收取深度保洁费和空气治理费。",
    ancillary_fees: "物业费、取暖费、宽带费及其他费用一律由乙方承担。",
    brokerage_fees: "转租时另收一个月中介费。",
    unilateral_increase: "房东有权单方面提高租金。",
    sale_vacate: "出售后承租人须无条件搬离。",
    assignment_limits: "任何情况下均禁止转租。",
    supplementary_terms: "中介口头承诺全部失效。",
    fee_splitting_trap: "名义租金之外另收高额管理费。",
    handover_inventory: "双方无需另附家电清单。",
  };
  assert.equal(contractRiskRules.length, 19);
  const clauses = segmentContractClauses(Object.values(cases).join("\n\n"));
  const findings = matchContractRisks(clauses);
  Object.keys(cases).forEach((id, index) => assert.ok(findings.some(f => f.riskId === id && f.clauseIndex === index), id));

  const safe = "出租人不得擅自进入房屋。经承租人同意后进入，紧急情况双方及时说明。押金在交割后七日内退还。因政策调整搬迁的，由双方协商补偿。合同期内甲方不得单方涨租。";
  assert.deepEqual(matchContractRisks(segmentContractClauses(safe)).filter(f => f.priority === "high"), []);
  for (const suffix of ["。另行约定", "；双方协商", "，未尽事宜双方协商", "\n双方协商"]) {
    assert.ok(matchContractRisks(segmentContractClauses("逾期后自动解约" + suffix)).some(f => f.riskId === "excessive_late_fee_or_auto_termination"));
  }
  assert.deepEqual(matchContractRisks(segmentContractClauses("双方协商后另行约定逾期滞纳金。")), []);
  const { resolveLegalBasisForFindings } = load("@/lib/contract/legal-basis-resolver");
  const model = load("@/lib/contract/review-model").buildContractReviewModel({
    clauses, findings, resolvedLegalBasisEntries: resolveLegalBasisForFindings(findings),
  });
  const input = load("@/lib/contract/ai-safe-input").buildContractReviewFullRedactedAiInput(model);
  const guard = load("@/lib/contract/ai-safe-input-route-guard").parseAndSanitizeContractReviewFullRedactedAiInput;
  assert.equal(guard(input).ruleSignals.length, input.ruleSignals.length);
  const bad = structuredClone(input);
  bad.ruleSignals[0].riskId = "not_a_rule";
  assert.throws(() => guard(bad));
});

test("六类缺失事项按上下文识别，三项签前核验可单独选取", () => {
  assert.equal(findMissingClauses("按月交租。").length, 6);
  const covered = "交房后三日内退还押金。附家电清单。交付前历史欠费由出租人付清。水电燃气按账单计费。报修后24小时内处理。经同意可以转租。";
  assert.deepEqual(findMissingClauses(covered), []);
  assert.ok(findMissingClauses("未附家电清单。").some(q => q.id === "handover_list"));
  assert.ok(findMissingClauses("承租人应当在五日内缴纳押金。").some(q => q.id === "deposit_deadline"));
  assert.equal(ownershipChecks.length, 3);
  const md = checklistMarkdown([ownershipChecks[0]]);
  assert.match(md, /- \[ \]/);
  assert.ok(!md.includes(ownershipChecks[1].text));
});

function docx(xml) {
  const name = Buffer.from("word/document.xml"), data = Buffer.from(xml), compressed = deflateRawSync(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50); header.writeUInt16LE(8, 8); header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(data.length, 22); header.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50); central.writeUInt16LE(8, 10);
  central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12); end.writeUInt32LE(header.length + name.length + compressed.length, 16);
  return Uint8Array.from(Buffer.concat([header, name, compressed, central, name, end])).buffer;
}

test("本地 TXT、MD、压缩 DOCX 多段含实体；扫描 PDF、格式和大小降级提示", async () => {
  const { extractDocxText, extractContractDocument, checkPdfText } = load("@/lib/contract/document-extract");
  const xml = "<w:document><w:body><w:p><w:r><w:t>租赁</w:t></w:r><w:r><w:t>合同</w:t></w:r></w:p><w:p><w:r><w:t>甲&amp;乙</w:t></w:r></w:p></w:body></w:document>";
  const wrapped = docx(xml);
  assert.equal(await extractDocxText(wrapped, async bytes => Uint8Array.from(inflateRawSync(bytes))), "租赁合同\n甲&乙");
  assert.equal(await extractContractDocument(new File([wrapped], "租约.docx")), "租赁合同\n甲&乙");
  for (const ext of ["txt", "md"]) assert.equal(await extractContractDocument(new File(["租赁合同"], "文件." + ext)), "租赁合同");
  await assert.rejects(extractContractDocument(new File(["%"], "bad.docx")), /未能/);
  await assert.rejects(extractContractDocument(new File(["x"], "a.png")), /请选择/);
  await assert.rejects(extractContractDocument(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "a.txt")), /5 MB/);
  assert.throws(() => checkPdfText("\n� 1"), /扫描图片件/);
  assert.equal(checkPdfText("本合同租期为十二个月"), "本合同租期为十二个月");
});

test("DOCX 同时解码大写命名和数字实体，越界码点保留原文供核对", async () => {
  const { extractDocxText } = load("@/lib/contract/document-extract");
  const xml = "<w:p><w:r><w:t>&AMP;&LT;&#X4E2D;&#20013;&#x110000;&#xD800;</w:t></w:r></w:p>";
  assert.equal(await extractDocxText(docx(xml)), "&<中中&#x110000;&#xD800;");
});

test("损坏签前待办读取回退，备份导入仍严格校验", t => {
  const { parseHouseFolioLocalDataImportJson } = load("@/lib/privacy/local-data-import");
  let raw = "{";
  globalThis.window = { localStorage: { getItem: () => raw } };
  t.after(() => { delete globalThis.window; });
  for (raw of ["{", "{}", "[null]"]) assert.deepEqual(store.getListingContractChecklist("a"), []);
  assert.throws(() => store.normalizeContractChecklists([null]));
  assert.equal(parseHouseFolioLocalDataImportJson(JSON.stringify({ [store.CONTRACT_CHECKLIST_KEY]: [null] })).ok, false);
});

test("签前待办只保存选择项，保留勾选并按房源清理", () => {
  const data = new Map([["housefolio:listings", JSON.stringify([{ id: "a", title: "甲" }, { id: "b", title: "乙" }])]]);
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key),
  } });
  const fullText = "原合同机密测试行。原文中双方约定具体租金与证件信息。";
  const candidate = { id: "question", text: "能否核对联系人电话13800138000？", source: "ai", category: "ai", rawOutput: fullText };
  store.saveListingContractChecklist("a", [candidate, ownershipChecks[0]]);
  store.saveListingContractChecklist("b", [ownershipChecks[0]]);
  const [ai] = store.getListingContractChecklist("a");
  assert.match(ai.text, /已脱敏/);
  store.toggleContractChecklistItem("a", ai.id, true);
  store.saveListingContractChecklist("a", [candidate]);
  assert.equal(store.getListingContractChecklist("a").length, 2);
  assert.equal(store.getListingContractChecklist("a")[0].checked, true);
  assert.doesNotMatch(data.get(store.CONTRACT_CHECKLIST_KEY), /原合同机密|rawOutput|13800138000/);
  assert.throws(() => store.normalizeContractChecklists([{ ...ai, source: "raw" }]));
  store.clearListingContractChecklist("a");
  assert.equal(store.getListingContractChecklist("a").length, 0);
  assert.equal(store.getListingContractChecklist("b").length, 1);
});

test("场景模型覆盖通用设置，共用默认 DeepSeek Flash", () => {
  const { getConfiguredDeepSeekModel, DEEPSEEK_DISPLAY_NAME } = load("@/lib/ai/deepseek-config");
  const keys = {compare:"AI_COMPARE_MODEL", contract:"CONTRACT_REVIEW_AI_MODEL", intake:"LISTING_INTAKE_AI_MODEL"};
  const previous = Object.fromEntries(["DEEPSEEK_MODEL", ...Object.values(keys)].map(key => [key, process.env[key]]));
  try {
    for (const key of Object.keys(previous)) delete process.env[key];
    for (const scene of Object.keys(keys)) assert.equal(getConfiguredDeepSeekModel(scene), "deepseek-flash");
    assert.equal(DEEPSEEK_DISPLAY_NAME, "DeepSeek Flash");
    process.env.DEEPSEEK_MODEL = "deepseek-v4-pro";
    for (const [scene, key] of Object.entries(keys)) {
      assert.equal(getConfiguredDeepSeekModel(scene), "deepseek-v4-pro");
      process.env[key] = "deepseek-v4-flash";
      assert.equal(getConfiguredDeepSeekModel(scene), "deepseek-v4-flash");
    }
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("签前核验经 Settings 整体还原，旧备份缺省可导入，删除房源清除其短问题", async t => {
  const storage = new Map();
  globalThis.window = Object.assign(new EventTarget(), {localStorage: {
    getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key),
  }});
  const {saveLocalListing} = load("@/lib/local-store/listings");
  const {getLocalHouseFolioDataSnapshot,clearLocalHouseFolioData} = load("@/lib/privacy/local-data");
  const {parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply} = load("@/lib/privacy/local-data-import");
  const {deleteListingCompletely} = load("@/lib/local-store/listing-deletion");
  t.mock.method(load("@/lib/storage/photos"), "clearListingPhotos", async () => {});
  for (const id of ["one", "two"]) {
    saveLocalListing({id,title:id,sourcePlatform:"manual",layout:"",district:"",addressHint:"",status:"draft",createdAt:""});
    store.saveListingContractChecklist(id,[{...ownershipChecks[0],rawContract:"PRIVATE_RAW_CONTRACT",rawAiOutput:"PRIVATE_AI_OUTPUT"}]);
  }
  store.toggleContractChecklistItem("one",ownershipChecks[0].id,true);
  const before=getLocalHouseFolioDataSnapshot();
  const exported=JSON.stringify(before);
  assert.doesNotMatch(exported,/PRIVATE_RAW_CONTRACT|PRIVATE_AI_OUTPUT|rawContract|rawAiOutput/);
  assert.equal(before.items.find(item=>item.key===store.CONTRACT_CHECKLIST_KEY).count,2);
  clearLocalHouseFolioData();
  assert.deepEqual(store.getListingContractChecklist("one"),[]);
  const parsed=parse(exported);
  assert.ok(parsed.ok);
  apply(parsed.payload);
  assert.equal(store.getListingContractChecklist("one")[0].checked,true);
  assert.ok(parse(JSON.stringify({version:"phase-1-local-demo",items:[{key:"housefolio:listings",exists:true,value:[{id:"old",title:"旧房源"}]}]})).ok);
  const invalid=structuredClone(before);
  invalid.items.find(item=>item.key===store.CONTRACT_CHECKLIST_KEY).value[0].checked=1;
  assert.equal(parse(JSON.stringify(invalid)).ok,false);
  await deleteListingCompletely("one");
  assert.deepEqual(store.getListingContractChecklist("one"),[]);
  assert.equal(store.getListingContractChecklist("two").length,1);
});

test("实务费用措辞命中，常规退租、据实结算和自然损耗约定零误报", () => {
  const scan = text => matchContractRisks(segmentContractClauses(text)).map(f => f.riskId);
  const examples = {
    excessive_early_termination_penalty: ["提前退租须付 2 个月租金作为违约金。","违约金为两个月租金。","违约金按月租金的200％计收。","提前解除合同，全年服务费不予退还。"],
    exit_fees: ["乙方须委托指定机构除螨。","墙面须零痕迹恢复原状。","家具损坏按新品原价赔偿。"],
    fee_splitting_trap: ["房租拆分为租金和服务费。","名义租金外另收管理费。","管理费一次性收取，概不退还。"],
  };
  for (const [id, sentences] of Object.entries(examples)) for (const sentence of sentences) assert.ok(scan(sentence).includes(id), sentence);
  for (const text of ["提前退租违约金为 1 个月租金。","按月据实结算物业费。","按实际租期按月结算服务费。","正常自然损耗由甲方承担。"]) assert.deepEqual(scan(text), []);
});
