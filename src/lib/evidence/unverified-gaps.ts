import { gapCopy, evidenceCopy } from "@/content/zh-cn";
import type { ListingContractReviewSummary } from "@/lib/core/decision-types";
import { evaluateFormaldehydeRisk, evaluateSharedHousingRisks, sharedHousingChoices } from "@/lib/viewing/china-safety";
import type { Listing } from "@/types/listing";
import type { CoreEvidenceField, ListingResearchRecord } from "@/types/listing-research";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { deriveFieldEvidence, type FieldEvidence } from "./field-evidence";

export type GapSeverity = "P0" | "P1";
export type UnverifiedGap = {
  id: string;
  severity: GapSeverity;
  category: "utility" | "cost" | "ownership" | "health" | "space" | "commute" | "contract" | "neighborhood" | "shared";
  field?: CoreEvidenceField;
  title: string;
  reason: string;
  suggestedAction: string;
  aiInvestigationHint: string;
};

type GapInput = {
  listing: Listing;
  research?: ListingResearchRecord | null;
  viewing?: ListingViewingRecord | null;
  review?: ListingContractReviewSummary | null;
  evidence?: readonly FieldEvidence[];
};

export function detectUnverifiedGaps({ listing, research, viewing, review, evidence }: GapInput): UnverifiedGap[] {
  const derived = deriveFieldEvidence(listing, research, viewing, review);
  const gaps: UnverifiedGap[] = [];
  function pending(field: CoreEvidenceField) {
    const level = (evidence ?? derived).find(i => i.field === field)?.level;
    // A manual level alone cannot supply a missing fact.
    return !level || level === "L0" || !derived.find(i => i.field === field)?.automatic;
  }
  function add(id: keyof typeof gapCopy, severity: GapSeverity, category: UnverifiedGap["category"], field?: CoreEvidenceField, note = "") {
    const [title, reason, suggestedAction, aiInvestigationHint] = gapCopy[id];
    gaps.push({ id, severity, category, field, title, reason: reason + note, suggestedAction, aiInvestigationHint });
  }

  if (pending("utilityType")) add("utilityType", "P0", "utility", "utilityType");
  if (pending("totalMonthlyFees")) add("totalMonthlyFees", "P0", "cost", "totalMonthlyFees");
  if (pending("ownershipType")) add("ownershipType", "P0", "ownership", "ownershipType");
  const air = evaluateFormaldehydeRisk(viewing?.formaldehydeChecks);
  if (air.level === "watch" || air.level === "high") add("airRisk", "P0", "health", "renovationAir");
  else if (pending("renovationAir")) add("renovationAir", "P0", "health", "renovationAir");
  if (review && (review.highCount > 0 || review.reconciliationSummary.some(item => item.status === "conflict"))) {
    add("contractRisk", "P0", "contract");
  }

  if (pending("area")) add("area", "P1", "space", "area");
  if (pending("hasElevator")) add("hasElevator", "P1", "space", "hasElevator");
  if (pending("registrationSupport")) add("registrationSupport", "P1", "contract", "registrationSupport");
  if (pending("commute")) add("commute", "P1", "commute", "commute");
  const shared = viewing?.sharedHousingChecks;
  const answered = Object.keys(sharedHousingChoices).some(key => {
    const value = shared?.[key as keyof typeof sharedHousingChoices];
    return value && value !== "unknown";
  });
  if (listing.rentalType === "shared" && (!answered || evaluateSharedHousingRisks(shared).length)) {
    add("shared", "P1", "shared");
  }
  if (!review && (viewing?.verbalPromises?.trim() || listing.status === "shortlisted")) {
    add("review", "P1", "contract");
  }
  if (viewing?.inspectionChecks?.neighborhood_night !== "pass") {
    const hasClue = research?.precheckAnnotations?.some(item => item.source === "external-ai" &&
      /周边|夜间|噪音|噪声|安全|路灯|治安|夜路|地铁|环境/.test(item.title + item.detail));
    add("neighborhood", "P1", "neighborhood", undefined, hasClue ? evidenceCopy.nearbyClue : "");
  }
  return gaps;
}
