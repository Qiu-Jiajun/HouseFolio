import type { ContractClauseSegment } from "@/lib/contract/clause-segmentation";

import type { contractUpgradeCopy } from "@/content/zh-cn";

import type { COMMUNITY_CONTRACT_RULE_IDS } from "@/data/packs/contract-rules";

export type CoreContractRiskId = keyof typeof contractUpgradeCopy.rules;
export type CommunityContractRiskId = (typeof COMMUNITY_CONTRACT_RULE_IDS)[number];
export type ContractRiskId = CoreContractRiskId | CommunityContractRiskId;

export type ContractRiskCategory =
  | "stability"
  | "privacy"
  | "payment"
  | "deposit"
  | "termination"
  | "repair";

export type ContractRiskPriority = "high" | "medium" | "low";

export type ContractRiskMatchStrategy = {
  anyKeywords?: readonly string[];
  allKeywords?: readonly string[];
  negativeKeywords?: readonly string[];
};

export type ContractRiskRule = ContractRiskMatchStrategy & {
  id: ContractRiskId;
  readonly source?: "core" | "community";
  category: ContractRiskCategory;
  priority: ContractRiskPriority;
  pattern: RegExp;
  ruleReason: string;
  legalBasisIds: readonly string[];
  shouldExplainWithAI: boolean;
};

export type ContractRiskFinding = {
  riskId: ContractRiskId;
  clauseId: ContractClauseSegment["id"];
  clauseIndex: number;
  category: ContractRiskCategory;
  priority: ContractRiskPriority;
  matchedPhrases: readonly string[];
  ruleReason: string;
  legalBasisIds: readonly string[];
  shouldExplainWithAI: boolean;
};
