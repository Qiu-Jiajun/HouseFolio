import type { ContractClauseSegment } from "@/lib/contract/clause-segmentation";

import type { contractUpgradeCopy } from "@/content/zh-cn";

export type ContractRiskId = keyof typeof contractUpgradeCopy.rules;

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
