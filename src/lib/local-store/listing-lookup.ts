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

function getSubjectiveAverageScore(
  ratings: ListingSubjectiveRatings | null
): number | null {
  if (!ratings) {
    return null;
  }

  return (ratings.light + ratings.quiet + ratings.decoration) / 3;
}

function attachCachedTransitCommuteMinutes(listings: Listing[]): Listing[] {
  return listings.map((listing) => {
    const shortest = getCommuteResultsForListing(listing.id)
      .filter(result => result.mode === "transit" && Number.isFinite(result.durationMinutes))
      .sort((a, b) => a.durationMinutes - b.durationMinutes)[0];

    if (!shortest) return { ...listing, commuteSource: listing.commuteMinutes !== undefined ? "listing" : undefined };
    const { walkingDistanceMeters, transferCount, transitCostYuan } = shortest;
    return {
      ...listing,
      commuteMinutes: Math.round(shortest.durationMinutes),
      commuteSource: "cachedTransit",
      transitDetails: { walkingDistanceMeters, transferCount, transitCostYuan },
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
    commuteMinutes: listing.commuteMinutes ?? null,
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
  const scores = getPortfolioScoreBreakdowns(getClientListingsForScoring());
  return attachComparisonSignals(await Promise.all(listings.map(async (listing) => {
    const photos = await getListingPhotos(listing.id).catch(() => undefined);
    return {
      ...buildComparisonInput({
        listing, viewing: getListingViewingRecord(listing.id) ?? undefined,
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
