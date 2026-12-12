import { contractRiskRules } from "./risk-rules";
import type { ContractClauseSegment } from "./clause-segmentation";
import type { ContractRiskFinding, ContractRiskPriority } from "./types";

const priorityRank: Record<ContractRiskPriority, number> = { high: 0, medium: 1, low: 2 };

function matchedPhrase(sentence: string, pattern: RegExp, id: string) {
  for (const match of sentence.matchAll(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"))) {
    const prefix = sentence.slice(0, match.index).split(/[，,]/).at(-1) ?? "";
    if (id === "landlord_entry_without_notice" && /(?:火情|紧急情况|紧急抢修)/.test(prefix)) continue;
    if (id !== "assignment_limits" && /(?:不得|不能|不可|禁止)(?:随时|擅自|单方|自行|没收|断水|断电)/.test(match[0])) continue;
    if (/(不得|不能|不可|禁止|不会|不应|无权)(?:以任何方式)?$/.test(prefix)) continue;
    if (/(?:双方协商|另行约定|经承租人同意后)/.test(prefix)) continue;
    if (/^(无|未使用|不使用)$/.test(prefix.trim()) && /贷款|租金贷/.test(match[0])) continue;
    return match[0];
  }
}

export function matchContractRisks(clauses: readonly ContractClauseSegment[]): ContractRiskFinding[] {
  const findings: ContractRiskFinding[] = [];
  clauses.forEach((clause, clauseIndex) => {
    const sentences = clause.text.split(/[。；;\n]+/);
    for (const rule of contractRiskRules) {
      const phrases = sentences.map(sentence => matchedPhrase(sentence, rule.pattern, rule.id)).filter((phrase): phrase is string => !!phrase);
      if (phrases.length) findings.push({
        riskId: rule.id, clauseId: clause.id, clauseIndex, category: rule.category, priority: rule.priority,
        ruleReason: rule.ruleReason, legalBasisIds: rule.legalBasisIds, shouldExplainWithAI: rule.shouldExplainWithAI,
        matchedPhrases: [...new Set(phrases)],
      });
    }
  });
  return findings.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || a.clauseIndex - b.clauseIndex);
}
