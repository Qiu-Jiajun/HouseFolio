import { COMMUNITY_CONTRACT_RULE_IDS, RAW_COMMUNITY_CONTRACT_RULE_PACKS } from "@/data/packs/contract-rules";
import { contractLegalBasisEntries } from "@/lib/contract/legal-basis";
import type { CommunityContractRiskId, ContractRiskRule } from "@/lib/contract/types";
import { assertPackCompliance, isPackDate, isPackObject, isPackText } from "./compliance-guard";

type BasisId = (typeof contractLegalBasisEntries)[number]["id"];
export type ContractRulePack = Pick<ContractRiskRule, "category" | "priority" | "ruleReason"> & {
  packVersion: 1;
  id: string;
  title: string;
  suggestedQuestion: string;
  legalBasisIds: BasisId[];
  pattern: string;
  flags?: "" | "i";
  positiveExamples: string[];
  negativeExamples: string[];
  lastVerifiedAt: string;
};

export function assertSafeRegexPattern(pattern: string, flags = "") {
  if (!isPackText(pattern) || pattern.length > 400 || (flags !== "" && flags !== "i")
    || /\\(?:[1-9]|k<)|\(\?<([=!])/.test(pattern)) {
    throw new Error("请使用简短、可独立匹配的条款表达式。");
  }
  // Inspect groups from the inside out, ignoring escaped literals and character classes.
  const groups: boolean[] = [];
  const shape = pattern.replace(/\\.|\[(?:\\.|[^\]\\])*\]/g, "_").replaceAll("(?:", "(");
  for (let i = 0; i < shape.length; i++) {
    if (shape[i] === "(") groups.push(false);
    if (shape[i] === ")") {
      const repeated = groups.pop();
      if (repeated && /[+*{]/.test(shape[i + 1] ?? "")) throw new Error("请去掉嵌套重复匹配。");
      if (repeated && groups.length) groups[groups.length - 1] = true;
    } else if (groups.length && /[+*{|?]/.test(shape[i])) {
      groups[groups.length - 1] = true;
    }
  }
  new RegExp(pattern, flags);
}

function examples(value: unknown) {
  return Array.isArray(value) && value.length >= 2 && value.every(isPackText) && new Set(value).size === value.length;
}

export function validateContractRulePack(input: unknown): ContractRulePack {
  if (!isPackObject(input) || input.packVersion !== 1 || !isPackText(input.id)
    || !/^community_[a-z0-9_]{3,50}$/.test(input.id)
    || !["stability", "privacy", "payment", "deposit", "termination", "repair"].some(c => input.category === c)
    || !["high", "medium", "low"].some(p => input.priority === p)
    || !Array.isArray(input.legalBasisIds) || !input.legalBasisIds.length
    || !input.legalBasisIds.every(id => contractLegalBasisEntries.some(entry => entry.id === id))
    || ![input.title, input.suggestedQuestion, input.ruleReason].every(isPackText)
    || !examples(input.positiveExamples) || !examples(input.negativeExamples)
    || !isPackDate(input.lastVerifiedAt) || !isPackText(input.pattern)
    || (input.flags !== undefined && typeof input.flags !== "string")) {
    throw new Error("请核对合同规则、参考依据和正反例。");
  }
  assertPackCompliance(input, { checkLegalWording: true });
  assertSafeRegexPattern(input.pattern, input.flags);
  return input as ContractRulePack;
}

export const COMMUNITY_CONTRACT_RULE_PACKS = RAW_COMMUNITY_CONTRACT_RULE_PACKS.map(validateContractRulePack);

type CommunityRule = ContractRiskRule & {
  id: CommunityContractRiskId;
  legalBasisIds: readonly BasisId[];
  source: "community";
};

export function compileCommunityContractRules(): CommunityRule[] {
  return COMMUNITY_CONTRACT_RULE_IDS.map(id => {
    const pack = COMMUNITY_CONTRACT_RULE_PACKS.find(entry => entry.id === id);
    if (!pack) throw new Error("缺少已登记的社区规则。");
    const { category, priority, legalBasisIds, ruleReason, pattern, flags } = pack;
    return { id, category, priority, legalBasisIds, ruleReason, pattern: new RegExp(pattern, flags),
      source: "community", shouldExplainWithAI: false };
  });
}
