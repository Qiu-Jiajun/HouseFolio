import { nextQuestionCopy as copy } from "@/content/zh-cn";
import { calculateChinaNetCost } from "@/lib/algorithm/china-finance";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { getContractRuleMeta } from "@/lib/contract/risk-rules";
import type { ListingContractReviewSummary } from "@/lib/core/decision-types";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import type { UnverifiedGap } from "./unverified-gaps";

export type NextQuestion = {
  id: string;
  question: string;
  badge: string;
  sourceLabel: string;
  targetHash: string;
  totalCount: number;
  priority: "conflict" | "p0" | "promise" | "p1";
};

export function pickNextQuestion({ listing, gaps, review, viewing }: {
  listing: Listing;
  gaps: readonly UnverifiedGap[];
  review?: ListingContractReviewSummary | null;
  viewing?: ListingViewingRecord | null;
}): NextQuestion | null {
  const questions = new Map<string, Omit<NextQuestion, "totalCount">>();
  function add(priority: NextQuestion["priority"], id: string, question: string, sourceLabel: string) {
    if (questions.has(question)) return;
    questions.set(question, { priority, id, question, sourceLabel, badge: copy.badges[priority], targetHash: "#detail-research" });
  }

  for (const item of review?.reconciliationSummary ?? []) {
    if (item.status === "conflict") add("conflict", "conflict-" + item.topic, copy.conflict(item.topic), copy.contract + " · " + item.topic);
  }
  if (review && review.highCount > 0) {
    const high = review.findings.filter(f => f.priority === "high");
    for (const finding of high) {
      const rule = getContractRuleMeta(finding.riskId);
      add("conflict", finding.riskId, rule.suggestedQuestion, copy.contract + " · " + rule.title);
    }
    if (!high.length) add("conflict", "contractRisk", copy.questions.contractRisk, copy.contract);
  }
  const contractAsked = questions.size > 0;
  for (const id of ["utilityType", "totalMonthlyFees", "ownershipType", "renovationAir", "airRisk", "contractRisk"] as const) {
    const gap = gaps.find(g => g.id === id);
    if (!gap || (id === "contractRisk" && contractAsked)) continue;
    const upfront = id === "totalMonthlyFees"
      ? calculateChinaNetCost(listing)?.fullInitialCashflow ?? calculateListingRealCost(listing)?.initialCashflow
      : undefined;
    add("p0", id, upfront === undefined ? copy.questions[id] : copy.fee(Math.round(upfront)), gap.title);
  }
  if (viewing?.verbalPromises?.trim() && !review) add("promise", "promise", copy.promise, copy.promiseSource);
  for (const id of ["area", "hasElevator", "registrationSupport", "commute", "shared", "neighborhood"] as const) {
    const gap = gaps.find(g => g.id === id);
    if (gap) add("p1", id, copy.questions[id], gap.title);
  }
  const first = questions.values().next().value;
  return first ? { ...first, totalCount: questions.size } : null;
}
