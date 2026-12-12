import type { Listing, ListingStatus } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { CORE_EVIDENCE_FIELDS, type CoreEvidenceField, type EvidenceLevel, type ListingResearchRecord } from "@/types/listing-research";
import type { ListingContractReviewSummary } from "@/lib/core/decision-types";
import type { InspectionItemId } from "@/lib/viewing/inspection-checklist";

export function isListingViewed(status: ListingStatus, record: ListingViewingRecord | null) {
  return Boolean(record?.viewedAt || record?.viewedWithoutTime || status === "visited");
}

const siteChecks: Partial<Record<CoreEvidenceField, InspectionItemId>> = {
  utilityType: "water_pressure",
};

const contractTopics: Partial<Record<CoreEvidenceField, RegExp>> = {
  utilityType: /水电|水费|电费|utility_|historical_bills/,
  totalMonthlyFees: /租金|月租|物业|中介|服务|费用|押付|取暖|供暖|免租|收费|管理费|fee|historical_bills|rent_financing|deposit_|unilateral_increase/,
  ownershipType: /产权|权属|出租|转租|二房东|sublease_|ownership_|assignment_limits/,
  registrationSupport: /备案|网签|个税|提取|公积金|税费|registration|tax_/,
};

function contractConflictFree(review: ListingContractReviewSummary, topic: RegExp) {
  return review.clauseCount > 0 && !review.missingClauseIds.some(key => topic.test(key)) &&
    !review.findings.some(finding => topic.test(finding.riskId)) &&
    !review.reconciliationSummary.some(item => item.status !== "matched" && topic.test(item.topic));
}

function contractClear(review: ListingContractReviewSummary, topic: RegExp) {
  return contractConflictFree(review, topic) &&
    review.reconciliationSummary.some(item => item.status === "matched" && topic.test(item.topic));
}

export function isContractConflictFreeUnmatched(
  review: ListingContractReviewSummary | null | undefined, field: CoreEvidenceField,
): boolean {
  const topic = contractTopics[field];
  return !!review && !!topic && contractConflictFree(review, topic) &&
    !review.reconciliationSummary.some(item => topic.test(item.topic));
}

export type FieldEvidence = {
  field: CoreEvidenceField;
  level?: EvidenceLevel;
  automatic?: EvidenceLevel;
  manual: boolean;
};

export function deriveFieldEvidence(listing: Listing, research?: ListingResearchRecord | null,
  viewing?: ListingViewingRecord | null, review?: ListingContractReviewSummary | null): FieldEvidence[] {
  const route = research?.externalCommute?.some(r => Number.isFinite(r.durationMinutes) && r.durationMinutes > 0);
  const air = Object.values(viewing?.formaldehydeChecks ?? {}).some(v => v && v !== "unknown");
  const known = (value: unknown) => value !== undefined && value !== "unknown" && value !== "";
  const present: Record<CoreEvidenceField, boolean> = {
    utilityType: known(listing.utilityType),
    totalMonthlyFees: [listing.agencyFeeMonths, listing.serviceFeeMonthly, listing.propertyFeeMonthly,
      listing.heatingFeeAnnual, listing.miscUpfrontFees].some(known),
    area: known(listing.area), ownershipType: known(listing.ownershipType),
    commute: known(listing.commuteMinutes) || !!route,
    renovationAir: air || !!research?.precheckAnnotations?.some(a => /装修|甲醛|通风/.test(a.title + a.detail)),
    hasElevator: known(listing.hasElevator), registrationSupport: known(listing.registrationSupport),
  };
  // Earlier versions asked only about water pressure, light, appliances and night access.
  const visited = isListingViewed(listing.status, viewing ?? null) &&
    !!viewing && viewing.updatedAt >= "2026-12-12";
  return CORE_EVIDENCE_FIELDS.map(field => {
    let automatic: EvidenceLevel | undefined = present[field] ? "L0" : undefined;
    if (field === "commute" && present[field] && (listing.commuteSource === "cachedTransit" || route)) automatic = "L1";
    if (field === "renovationAir" && air) automatic = "L2";
    const check = siteChecks[field];
    if (present[field] && visited && check && viewing?.inspectionChecks?.[check] === "pass") automatic = "L2";
    const topic = contractTopics[field];
    if (present[field] && topic && review && review.listingId === listing.id && contractClear(review, topic)) {
      automatic = "L3";
    }
    const override = research?.fieldEvidence?.[field];
    return { field, level: override?.level ?? automatic, automatic, manual: !!override };
  });
}

export function recordedCount(fields: readonly FieldEvidence[]): number {
  return fields.filter(item => item.automatic !== undefined).length;
}

export function verifiedCount(fields: readonly FieldEvidence[]): number {
  return fields.filter(item => item.level && item.level !== "L0" && item.automatic !== undefined).length;
}

export function isManualWithoutFact(item: FieldEvidence): boolean {
  return item.manual && item.automatic === undefined;
}
