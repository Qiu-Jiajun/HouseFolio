import { getContractRuleMeta } from "@/lib/contract/risk-rules";
export { COMMUNITY_CONTRACT_RULE_PACKS, validateContractRulePack, assertSafeRegexPattern } from "@/lib/packs/contract-rule-pack";
import { contractReviewCopy } from "@/content/zh-cn";
import { segmentContractClauses } from "@/lib/contract/clause-segmentation";
import { resolveLegalBasisForFindings as resolveLegalBasisEntries } from "@/lib/contract/legal-basis-resolver";
import { findMissingClauses as detectMissingClauses } from "@/lib/contract/missing-clauses";
import { reconcileContractWithListing } from "@/lib/contract/promise-reconciliation";
import { buildContractReviewModel } from "@/lib/contract/review-model";
import { matchContractRisks } from "@/lib/contract/risk-matcher";
import { redactForExternalAi } from "@/lib/privacy/ai-out-redact";
import type { Listing } from "@/types/listing";

export {
  BUILTIN_RECIPES, parseDecisionRecipeJson, diffRecipeApplication, buildPreferencesPatchFromRecipe, exportRecipeFromPreferences,
} from "@/lib/packs/decision-recipe";
export { CITY_PACKS, findCityPack, getCityPack, validateCityPack } from "@/lib/packs/city-pack";
export { evaluateCashCushion } from "@/lib/algorithm/cash-cushion";
export { calculateSubleaseVsBreakLease } from "@/lib/algorithm/sublease-stoploss";
export { generateWechatConfirmation } from "@/lib/humanitarian/wechat-confirmation";
export { evaluateSoloSafetyRisks } from "@/lib/viewing/china-safety";
export { calculateListingRealCost } from "@/lib/algorithm/cost";
export { calculateChinaNetCost } from "@/lib/algorithm/china-finance";
export { evaluateListingVeto } from "@/lib/algorithm/veto";
export { aggregateCommute, getAggregatedTransitDetails } from "@/lib/algorithm/commute-aggregation";
export { deriveFieldEvidence } from "@/lib/evidence/field-evidence";
export { detectUnverifiedGaps } from "@/lib/evidence/unverified-gaps";
export { parseImportBundle } from "@/lib/intake/import-bundle-data";
export { redactForExternalAi };
export type { UserDecisionPreferences, ListingContractReviewSummary } from "./decision-types";

type AuditInput = {
  contractText: string;
  listing?: Pick<Listing, "rent" | "paymentCycle" | "utilityType" | "propertyFeeMonthly" | "serviceFeeMonthly">;
  verbalPromises?: string;
};

export function auditContractClauses({ contractText, listing, verbalPromises }: AuditInput) {
  const clauses = segmentContractClauses(contractText);
  const findings = matchContractRisks(clauses);
  const model = buildContractReviewModel({
    clauses, findings, resolvedLegalBasisEntries: resolveLegalBasisEntries(findings),
  });
  const redact = (value: string) => redactForExternalAi(value).text;
  const promises = reconcileContractWithListing(contractText, listing ?? {}, verbalPromises ? { verbalPromises } : null);
  return {
    counts: model.counts,
    findings: model.findings.map(({ riskId, priority, category, clauseIndex, ruleReason, legalBasisIds, matchedPhrases }) => ({
      riskId, priority, category, clauseIndex, ruleReason, legalBasisIds,
      title: getContractRuleMeta(riskId).title,
      excerpts: matchedPhrases.map(phrase => redact(phrase).slice(0, 140)),
    })),
    legalBasisEntries: model.legalBasisEntries,
    missingClauses: detectMissingClauses(contractText),
    reconciliation: promises.map(({ topic, status, detail, suggestedQuestion }) => ({
      topic, status, detail: redact(detail), suggestedQuestion: suggestedQuestion && redact(suggestedQuestion),
    })),
    disclaimer: contractReviewCopy.disclaimer,
  };
}
