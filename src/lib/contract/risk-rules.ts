import { COMMUNITY_CONTRACT_RULE_PACKS, compileCommunityContractRules } from "@/lib/packs/contract-rule-pack";
import { contractUpgradeCopy } from "@/content/zh-cn";
import type { ContractRiskCategory, CoreContractRiskId, ContractRiskId, ContractRiskPriority, ContractRiskRule } from "./types";

type BasisId = (typeof import("./legal-basis").contractLegalBasisEntries)[number]["id"];

function rule<Id extends CoreContractRiskId>(id: Id, category: ContractRiskCategory, priority: ContractRiskPriority, pattern: RegExp, legalBasisIds: readonly BasisId[] = ["housing_rental_context"]): ContractRiskRule & { id: Id; legalBasisIds: readonly BasisId[] } {
  return { source: "core", id, category, priority, pattern, legalBasisIds, ruleReason: contractUpgradeCopy.rules[id][2], shouldExplainWithAI: false };
}

export const coreContractRiskRules = [
  rule("policy_clearance_no_compensation", "stability", "high", /(?:清退|征收|拆迁|腾退|整治).{0,45}(?:不予|不给|不作|无需|不承担|不提供|无任何|无)(?:任何)?(?:补偿|赔偿)/, ["lease_stability_policy_clearance_context"]),
  rule("landlord_entry_without_notice", "privacy", "high", /(?:随时|自行|擅自|无需(?:提前)?通知|不经(?:租客|乙方|承租人)同意).{0,10}(?:入室|进入|进屋|入户|检查房屋)|(?:入室|入户).{0,6}(?:无需|不用)通知/, ["landlord_entry_living_privacy_context"]),
  rule("excessive_late_fee_or_auto_termination", "payment", "medium", /(?:逾期|拖欠租金).{0,50}(?:滞纳金|自动解(?:除|约)|立即解(?:除|约)|断水|断电|清退|日息|日.{0,4}\d+(?:\.\d+)?[%％])/, []),
  rule("unclear_deposit_deduction", "deposit", "medium", /(?:没收|无故扣除|视情况扣除|任意扣除|自行扣除)押金|押金(?:一律|概|全部)?不退|其他损失.{0,15}扣除押金/, ["deposit_handling_refund_context"]),
  rule("excessive_early_termination_penalty", "termination", "medium", /提前(?:退租|解除|终止).{0,50}(?:全部剩余租金|剩余(?:全部)?租金|没收|押金不退|高额违约金|(?:[二两三四五六七八九十2-9]|[1-9]\d+)\s*个?月.{0,8}违约金|[2-9]00[%％].{0,8}违约金|(?:全年|全部)?服务费.{0,6}(?:不退|不予退))|违约金\s*(?:为|按|相当于|按月租金的|为月租金的)?\s*(?:(?:[二两三四五六七八九十2-9]|[1-9]\d+)\s*个?月|[2-9]00[%％])/, []),
  rule("repair_responsibility_shifted_to_tenant", "repair", "medium", /(?:一切维修|全部维修|维修费用|自然损耗).{0,28}(?:乙方|承租人|租客)(?:自行|全部)?承担|(?:乙方|承租人|租客)承担.{0,12}(?:一切维修|全部维修|自然损耗)/, ["repair_responsibility_context"]),
  rule("sublease_authority", "stability", "medium", /二房东|(?:未(?:提供|取得)|没有|无需).{0,14}(?:书面转租授权|转租授权|房东同意|产权人同意)|(?:转租|转出租).{0,16}(?:未获授权|无书面授权)/),
  rule("ownership_encumbrance", "stability", "medium", /(?:房屋|房产|产权).{0,8}(?:已抵押|被查封|权属不明)|(?:产权|出租人身份|权属)(?:信息|证明|证件)?(?:缺失|不明|无法核验)|(?:不提供|未出示).{0,5}(?:产权证|权属证明|身份证明)/),
  rule("rent_financing", "payment", "medium", /租金贷|租房贷|长收短付|(?:租金|房租).{0,6}(?:金融分期|年付|按年预付)|(?:年付|预付一年)(?:租金|房租)/),
  rule("utility_markup", "payment", "medium", /商水商电|商业水电|水电.{0,6}商业标准|(?:水费|电费|水电费).{0,12}(?:加价|另加|上浮)|加价转供(?:水|电)/),
  rule("exit_fees", "payment", "medium", /(?:深度保洁费|折旧费|空气治理费)|退租.{0,14}(?:清洁费|保洁费|除螨|消杀)|指定(?:机构|公司|第三方).{0,14}(?:保洁|清洁|除螨|消杀|检测)|(?:墙面|漆面|地板|家具|房屋).{0,12}(?:零痕迹|无任何痕迹|完全恢复原状|恢复全新)|(?:按新品|按原价|照价全额).{0,6}(?:赔偿|扣除)/),
  rule("ancillary_fees", "payment", "medium", /(?:物业费|供暖费|取暖费|宽带费).{0,24}(?:一切费用|全部|均|一律|另议|待定|另行确定)|(?:租客|乙方|承租人).{0,5}承担(?:一切|所有).{0,12}(?:杂费|物业|取暖|宽带)/),
  rule("brokerage_fees", "payment", "medium", /中介费.{0,16}(?:不退|不予退|再次收|重复收)|转租.{0,18}(?:再收|另收|重复|重新).{0,5}中介费/),
  rule("unilateral_increase", "payment", "medium", /(?:甲方|出租人|房东).{0,10}(?:单方|自行|随时).{0,8}(?:调(?:整|高)|上调|提高|增加|涨).{0,4}(?:租金|房租|租)|单方涨租/),
  rule("sale_vacate", "stability", "medium", /(?:出售|售房|卖房|房屋出卖).{0,25}(?:无条件|立即|须|应当|必须).{0,7}(?:腾退|搬离|搬出|腾房)/),
  rule("assignment_limits", "termination", "medium", /(?:一律|绝对|任何情况(?:下)?均?)禁止转租|禁止转租|不得转租|转租.{0,8}(?:高额手续费|手续费.{0,6}(?:个月|月租))/),
  rule("supplementary_terms", "stability", "medium", /口头(?:承诺|约定).{0,9}(?:一律无效|全部失效|均无效|不予认可)|(?:手写|补充条款).{0,10}(?:无条件优先|覆盖原约定|覆盖正文)/),
  rule("handover_inventory", "stability", "medium", /(?:不附|不提供|不制作|未附|缺少|无需).{0,8}(?:交割清单|家电清单|物品清单)|(?:交割清单|家电清单)(?:缺失|省略)/),
  rule("fee_splitting_trap", "payment", "medium", /(?:服务费|管理费).{0,16}(?:一律不退|概不退还|不予退还|不退还|一次性收取.{0,8}不退)|(?:租金|房租).{0,14}(?:拆分为|拆分成|分为).{0,16}(?:服务费|管理费)|(?:低租金|低房租|名义租金).{0,16}(?:高额?|另收).{0,10}(?:服务费|管理费)/),
] as const;

export const contractRiskRules = [...coreContractRiskRules, ...compileCommunityContractRules()] as const;

export function isKnownContractRiskId(value: string): value is ContractRiskId {
  return contractRiskRules.some(rule => rule.id === value);
}

export function getContractRuleMeta(riskId: ContractRiskId) {
  if (Object.hasOwn(contractUpgradeCopy.rules, riskId)) {
    const [title, suggestedQuestion, ruleReason] = contractUpgradeCopy.rules[riskId as CoreContractRiskId];
    return { title, suggestedQuestion, ruleReason, source: "core" as const };
  }
  const pack = COMMUNITY_CONTRACT_RULE_PACKS.find(rule => rule.id === riskId);
  if (!pack) throw new Error(contractUpgradeCopy.invalid);
  const { title, suggestedQuestion, ruleReason } = pack;
  return { title, suggestedQuestion, ruleReason, source: "community" as const };
}
