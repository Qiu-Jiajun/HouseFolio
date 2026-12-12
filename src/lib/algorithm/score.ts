import { rc2Copy } from "@/content/zh-cn";
export type ScoreInput = {
  id: string
  effectiveMonthlyCost?: number | null
  rent?: number | null
  area?: number | null
  commuteMinutes?: number | null
  lifeCircleScore?: number | null
  subjectiveAverageScore?: number | null
}

export type ScoreBreakdown = {
  listingId: string
  totalScore: number
  rentScore: number
  areaScore: number
  commuteScore: number
  lifeCircleScore: number
  subjectiveScore: number
  informationSufficiency: "sufficient" | "insufficient"
  coverage: number
  lifeCircleActive: boolean
  explanation: string
}

export type ScoreWeights = {
  rent: number
  area: number
  commute: number
  lifeCircle: number
  subjective: number
}

/**
 * HouseFolio 作品集预览版I: L2 reference scoring algorithm.
 *
 * Product boundary:
 * - This is a reference score, not a final recommendation.
 * - Different users may care about different dimensions.
 * - Some users may have veto conditions, so a high score does not mean "best choice".
 * - Later versions should support custom weights and veto rules.
 *
 * Architecture boundary:
 * - This belongs to L2 algorithm layer.
 * - It does not call LLM.
 * - It does not call database.
 * - It does not call map API.
 * - It does not judge whether a listing is real.
 */
export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = {
  rent: 0.25,
  area: 0.2,
  commute: 0.25,
  lifeCircle: 0.15,
  subjective: 0.15,
}

const clamp = (value: number) => Math.max(0, Math.min(10, value));
const round = (value: number) => Math.round(value * 100) / 100;
const known = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

export function calculatePortfolioScores(
  listings: ScoreInput[], weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS,
): ScoreBreakdown[] {
  return listings.map(listing => {
    const cost = listing.effectiveMonthlyCost ?? listing.rent;
    const { area, commuteMinutes, lifeCircleScore, subjectiveAverageScore } = listing;
    const rentScore = known(cost) ? clamp(12 - cost / 1000) : 0;
    const areaScore = known(area) ? clamp(area / 7) : 0;
    const commuteScore = known(commuteMinutes) ? clamp(11 - commuteMinutes / 9) : 0;
    const lifeCircleActive = known(lifeCircleScore);
    const lifeScore = lifeCircleActive ? clamp(lifeCircleScore) : 0;
    const subjectiveScore = known(subjectiveAverageScore) ? clamp(subjectiveAverageScore * 2) : 0;
    const availableWeight = weights.rent + weights.area + weights.commute + weights.subjective +
      (lifeCircleActive ? weights.lifeCircle : 0);
    const totalScore = availableWeight > 0 ? round((rentScore * weights.rent + areaScore * weights.area +
      commuteScore * weights.commute + subjectiveScore * weights.subjective + lifeScore * weights.lifeCircle) / availableWeight) : 0;
    const coverage = Math.round([cost, area, commuteMinutes, lifeCircleScore, subjectiveAverageScore].filter(known).length * 20);
    const sufficient = [cost, area, commuteMinutes].every(known);
    return {
      listingId: listing.id, totalScore, rentScore: round(rentScore), areaScore: round(areaScore),
      commuteScore: round(commuteScore), subjectiveScore: round(subjectiveScore), lifeCircleScore: round(lifeScore),
      coverage, lifeCircleActive, informationSufficiency: sufficient ? "sufficient" : "insufficient",
      explanation: rc2Copy.scoreExplanation(cost, area, commuteMinutes, coverage, sufficient, lifeCircleActive),
    };
  });
}

export function getScoreByListingId(
  scores: ScoreBreakdown[],
  listingId: string
): ScoreBreakdown | undefined {
  return scores.find((score) => score.listingId === listingId)
}