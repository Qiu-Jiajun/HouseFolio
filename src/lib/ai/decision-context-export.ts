import { getContractRuleMeta } from "@/lib/contract/risk-rules";
import { aiBriefCopy as copy, inspectionCopy, reconciliationCopy } from "@/content/zh-cn";
import { calculateChinaNetCost } from "@/lib/algorithm/china-finance";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { deriveFieldEvidence } from "@/lib/evidence/field-evidence";
import { detectUnverifiedGaps } from "@/lib/evidence/unverified-gaps";
import { computeCommunityChannelSpreads } from "@/lib/intake/bundle-merge";
import { buildListingTagMap } from "@/lib/keytag/tag-numbers";
import { getListingContractReview } from "@/lib/local-store/listing-contract-reviews";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { loadListingNotes, loadListingRatings } from "@/lib/local-store/listing-notes";
import { getListingResearchRecords } from "@/lib/local-store/listing-research";
import { getListingViewingRecords } from "@/lib/local-store/listing-viewing-records";
import { getUserPreferences } from "@/lib/local-store/user-preferences";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import { redactForExternalAi, type RedactCategory } from "@/lib/privacy/ai-out-redact";
import { getListingPhotos } from "@/lib/storage/photos";
import { evaluateFormaldehydeRisk, evaluateSharedHousingRisks } from "@/lib/viewing/china-safety";
import { inspectionItemIds } from "@/lib/viewing/inspection-checklist";
import type { AiDecisionBrief, AiDecisionEntry } from "@/types/ai-workspace-context";
import { CLAIM_FIELDS } from "@/types/listing-research";

export const AI_BRIEF_LIMIT = 10;

function prompt(jsonText: string, tagNo: string) {
  const { assistantLabel, ...example } = copy.example;
  const format = {
    format: "housefolio-ai-review-patch", patchVersion: 1, assistantLabel,
    generatedAt: new Date().toISOString(),
    items: [{ tagNo, kind: "question", severity: "warn", ...example, references: [] }],
  };
  return [...copy.task, jsonText, copy.reply, JSON.stringify(format, null, 2)].join("\n\n");
}

export async function buildAiDecisionBrief(listingIds: readonly string[],
  options: { includeNotes?: boolean; limit?: number } = {}): Promise<AiDecisionBrief> {
  const all = getAllClientListings();
  const tags = buildListingTagMap(all);
  const byId = new Map(all.map(l => [l.id, l]));
  const chosen = [...new Set(listingIds)].flatMap(id => byId.get(id) ?? []).slice(0, Math.max(0, options.limit ?? AI_BRIEF_LIMIT));
  const preferences = getUserPreferences();
  const records = getListingResearchRecords();
  const spreads = computeCommunityChannelSpreads(all, records);
  const visits = getListingViewingRecords();
  // Notes can mention the contact of a different property in the same comparison.
  const secrets = visits.flatMap(v => [
    v.contactName && v.contactName.length >= 2 ? v.contactName : "",
    v.contactChannel && v.contactChannel.length >= 4 ? v.contactChannel : "",
    v.sharedHousingChecks?.roommateProfile ?? "",
  ]).filter(Boolean);
  const categories = new Set<RedactCategory>();
  let hitCount = 0;
  function clean(value: string) {
    const result = redactForExternalAi(value, secrets);
    hitCount += result.hitCount;
    result.categories.forEach(c => categories.add(c));
    return result.text;
  }

  const listings = await Promise.all(chosen.map(async (listing): Promise<AiDecisionEntry> => {
    const { id, rent, area, district, layout, rentalType, orientation, hasElevator, ownershipType, utilityType,
      registrationSupport, heatingType, paymentCycle, leaseMonths, agencyFeeMonths, serviceFeeMonthly,
      propertyFeeMonthly, heatingFeeAnnual, miscUpfrontFees, freeRentDays, commuteMinutes, commuteSource } = listing;
    const research = records.find(r => r.listingId === id);
    const viewing = visits.find(v => v.listingId === id) ?? null;
    const review = getListingContractReview(id);
    const rating = loadListingRatings(id);
    const cost = calculateListingRealCost(listing);
    const net = calculateChinaNetCost(listing, preferences);
    const evidence = deriveFieldEvidence(listing, research, viewing, review);
    const inspection = (state: "pass" | "issue") => inspectionItemIds
      .filter(key => viewing?.inspectionChecks?.[key] === state).map(key => inspectionCopy.items[key].title);
    const { level, reasons } = evaluateFormaldehydeRisk(viewing?.formaldehydeChecks);
    const photoCount = await getListingPhotos(id).then(photos => photos.length).catch(() => null);
    return {
      factSheet: {
        tagNo: "#" + tags.get(id)!.label, rent, area, district: clean(district ?? ""), layout: clean(layout ?? ""),
        rentalType, orientation, hasElevator, ownershipType, utilityType, registrationSupport, heatingType,
        paymentCycle, leaseMonths, agencyFeeMonths, serviceFeeMonthly, propertyFeeMonthly, heatingFeeAnnual,
        miscUpfrontFees, freeRentDays, commuteMinutes, commuteSource, photoCount,
        effectiveMonthlyCost: cost?.effectiveMonthlyCost ?? null, netOutOfPocketMonthly: net?.netOutOfPocketMonthly ?? null,
        fullInitialCashflow: net?.fullInitialCashflow ?? null, rentPerSqm: cost?.rentPerSqmMonthly ?? null,
        vetoReasons: listing.vetoReasons?.map(clean) ?? [],
        externalCommute: (research?.externalCommute ?? []).map(route => ({
          summary: clean(route.summary), durationMinutes: route.durationMinutes, mode: route.mode,
          walkingDistanceMeters: route.walkingDistanceMeters, transferCount: route.transferCount, transitCostYuan: route.transitCostYuan,
        })),
        priceChanges: (research?.priceAndClaimHistory ?? []).map(({ changedAt, before, after }) => ({
          date: new Date(changedAt).toISOString().slice(0, 10), before: before.rent, after: after.rent,
          changedTerms: CLAIM_FIELDS.filter(key => before[key] !== after[key]),
        })),
        channelSpread: spreads.get(id),
      },
      fieldEvidence: {
        status: listing.status, viewed: isListingViewed(listing.status, viewing),
        expectedRating: viewing?.expectedRating, overallRating: viewing?.overallRating,
        ratings: { light: rating?.light, quiet: rating?.quiet, decoration: rating?.decoration },
        inspection: { passed: inspection("pass"), issues: inspection("issue") },
        formaldehyde: { level, reasons }, sharedRisks: evaluateSharedHousingRisks(viewing?.sharedHousingChecks),
        verbalPromises: viewing?.verbalPromises && clean(viewing.verbalPromises),
        notes: options.includeNotes === false ? [] : [...loadListingNotes(id).map(n => n.content),
          viewing?.preVisitMemo, viewing?.postVisitImpression].flatMap(note => note ? [clean(note)] : []),
        surroundingNotes: research?.surroundingNotes && clean(research.surroundingNotes),
        contractReview: review ? {
          clauseCount: review.clauseCount, highCount: review.highCount, mediumCount: review.mediumCount, lowCount: review.lowCount,
          highRiskTitles: [...new Set(review.findings.filter(f => f.priority === "high").map(f => getContractRuleMeta(f.riskId).title))],
          // Only known topic labels may leave the device. Never use a matched phrase or clause excerpt.
          conflicts: review.reconciliationSummary.filter(i => i.status === "conflict").map(i =>
            Object.values(reconciliationCopy).some(label => label === i.topic) ? i.topic : reconciliationCopy.other),
        } : undefined,
        levels: evidence.map(({ field, level }) => ({ field, level: level ?? null })),
        precheckAnnotations: (research?.precheckAnnotations ?? []).map(item => ({
          source: item.source, severity: item.severity, kind: item.kind, title: clean(item.title), detail: clean(item.detail),
          suggestedQuestion: item.suggestedQuestion && clean(item.suggestedQuestion),
        })),
      },
      unverifiedGaps: detectUnverifiedGaps({ listing, research, viewing, review, evidence }),
    };
  }));
  const context = { listings };
  const jsonText = JSON.stringify(context, null, 2);
  return {
    context, jsonText, markdownPrompt: prompt(jsonText, listings[0]?.factSheet.tagNo ?? "#01"),
    includedFields: copy.included.map(field => options.includeNotes === false ? field.replace("笔记、", "") : field),
    redactedSummary: { hitCount, categories: [...categories], blockedFields: copy.blocked },
    omittedCount: new Set(listingIds).size - listings.length,
  };
}
