import { getListingResearchRecords } from "./listing-research";
import { aggregateCommute, getAggregatedTransitDetails } from "@/lib/algorithm/commute-aggregation";
import { evaluateListingVeto } from "@/lib/algorithm/veto";
import { sortVetoReasons } from "@/lib/keytag/veto-order";
import { decisionLabels, zhCN } from "@/content/zh-cn";
import { getUserPreferences } from "./user-preferences";
import { loadWorkLocations } from "./work-locations";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { attachComparisonSignals, buildComparisonInput } from "@/lib/algorithm/comparison";
import { getListingPhotos } from "@/lib/storage/photos";
import type { Listing } from "@/types/listing";
import type { ListingSubjectiveRatings } from "@/types/listing-note";
import type { ScoreBreakdown, ScoreInput } from "@/lib/algorithm/score";
import {
  calculatePortfolioScores,
  getScoreByListingId,
} from "@/lib/algorithm/score";
import { getListingViewingRecord } from "./listing-viewing-records";
import { loadLocalListings } from "@/lib/local-store/listings";
import { loadListingNotes, loadListingRatings } from "@/lib/local-store/listing-notes";
import { applyListingStatusOverrides } from "@/lib/local-store/listing-status";
import { getCommuteResultsForListing } from "@/lib/local-store/commute-results";

function getBaseClientListings(): Listing[] {
  return applyListingStatusOverrides(loadLocalListings());
}

export function getSubjectiveAverageScore(
  ratings: Pick<ListingSubjectiveRatings, "light" | "quiet" | "decoration"> | null
): number | null {
  if (!ratings) {
    return null;
  }

  const values = [ratings.light, ratings.quiet, ratings.decoration]
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function attachCachedTransitCommuteMinutes(listings: Listing[]): Listing[] {
  const preferences = getUserPreferences();
  const workLocations = loadWorkLocations();
  const research = new Map(getListingResearchRecords().map(row => [row.listingId, row]));
  return listings.map(listing => {
    const results = getCommuteResultsForListing(listing.id);
    const real = aggregateCommute(results.filter(r => !r.isMock), workLocations, preferences);
    const external = real.minutes === undefined ? research.get(listing.id)?.externalCommute?.find(
      route => Number.isFinite(route.durationMinutes) && route.durationMinutes > 0) : undefined;
    const aggregate = real.minutes !== undefined ? real :
      aggregateCommute(external ? [] : results.filter(r => r.isMock), workLocations, preferences);
    const minutes = aggregate.minutes ?? external?.durationMinutes ?? listing.commuteMinutes;
    const commuteSource = real.minutes !== undefined ? "cachedTransit" : external ? "externalMeasured" :
      aggregate.minutes !== undefined ? "mockEstimate" : minutes !== undefined ? "listing" : undefined;
    const parts = aggregate.anchors.map(a => `${a.anchorName} ${a.durationMinutes} ${zhCN.common.minute}`);
    const anchorSummary = aggregate.mode === "dual_sum" && aggregate.minutes !== undefined
      ? decisionLabels.dualSum(parts[0], parts[1], aggregate.minutes)
      : parts.length >= 2 ? parts.join(" / ") : undefined;
    const veto = evaluateListingVeto(listing, preferences, { ...aggregate, minutes });
    return {
      ...listing, commuteMinutes: minutes, scoreCommuteMinutes: aggregate.scoreMinutes ?? minutes,
      commuteSource,
      transitDetails: external ? {
        walkingDistanceMeters: external.walkingDistanceMeters, transferCount: external.transferCount,
        transitCostYuan: external.transitCostYuan,
      } : getAggregatedTransitDetails(aggregate),
      anchorSummary: external?.summary ?? anchorSummary,
      commuteBasis: aggregate.anchors.length >= 2 ? decisionLabels.mode[aggregate.mode] : undefined,
      // C3 / N1: sort BEFORE mapping to strings; vetoCodes is derived, never persisted.
      vetoCodes: sortVetoReasons(veto.reasons).map(r => r.code),
      vetoReasons: sortVetoReasons(veto.reasons).map(r => r.code === "commute" && aggregate.mode === "dual_sum" && aggregate.minutes !== undefined
        ? decisionLabels.dualSumCommute(r.excess ?? 0) : r.code === "budget" || r.code === "commute" ? decisionLabels[r.code](r.excess ?? 0) : decisionLabels[r.code]),
    };
  });
}

function getClientListingsForScoring(): Listing[] {
  return attachCachedTransitCommuteMinutes(getBaseClientListings());
}

function toScoreInput(listing: Listing): ScoreInput {
  const ratings = loadListingRatings(listing.id);

  return {
    id: listing.id,
    rent: listing.rent,
    effectiveMonthlyCost: calculateListingRealCost(listing)?.effectiveMonthlyCost,
    area: listing.area,
    commuteMinutes: listing.scoreCommuteMinutes ?? null,
    lifeCircleScore: listing.lifeCircleScore ?? null,
    subjectiveAverageScore: getSubjectiveAverageScore(ratings),
  };
}

function getPortfolioScoreBreakdowns(listings: Listing[]): ScoreBreakdown[] {
  const scoreInputs = listings.filter(item => item.rent !== undefined || item.area !== undefined || item.commuteMinutes !== undefined).map(toScoreInput);
  return calculatePortfolioScores(scoreInputs);
}

function attachReferenceScores(listings: Listing[]): Listing[] {
  const scores = getPortfolioScoreBreakdowns(listings);

  return listings.map((listing) => {
    const score = getScoreByListingId(scores, listing.id);

    return {
      ...listing,
      compositeScore: score?.totalScore,
    };
  });
}

export function getViewingDrawerVersion(id: string): string {
  const listing = getBaseClientListings().find(item => item.id === id);
  return JSON.stringify([listing?.status, getListingViewingRecord(id)]);
}

export function getAllClientListings(): Listing[] {
  return attachReferenceScores(getClientListingsForScoring());
}

export function findClientListingById(id: string): Listing | undefined {
  return getAllClientListings().find((listing) => listing.id === id);
}

export function findClientListingScoreById(
  id: string
): ScoreBreakdown | undefined {
  const listings = getClientListingsForScoring();
  const scores = getPortfolioScoreBreakdowns(listings);

  return getScoreByListingId(scores, id);
}

export async function getComparisonModels(listings: Listing[]) {
  const preferences = getUserPreferences();
  const scores = getPortfolioScoreBreakdowns(getClientListingsForScoring());
  return attachComparisonSignals(await Promise.all(listings.map(async (listing) => {
    const photos = await getListingPhotos(listing.id).catch(() => undefined);
    return {
      ...buildComparisonInput({
        listing, preferences, viewing: getListingViewingRecord(listing.id) ?? undefined,
        scoreBreakdown: getScoreByListingId(scores, listing.id),
        commuteResults: getCommuteResultsForListing(listing.id),
        subjectiveRatings: loadListingRatings(listing.id) ?? undefined,
      }),
      hasNotes: loadListingNotes(listing.id).length > 0,
      hasPhotos: photos ? photos.length > 0 : undefined,
      photoCount: photos?.length,
    };
  })));
}
