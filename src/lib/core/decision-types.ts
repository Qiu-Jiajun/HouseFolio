import type { InspectionItemId } from "@/lib/viewing/inspection-checklist";
import type { SoloSafetyChecks } from "@/lib/viewing/china-safety";
import type { ContractRiskId, ContractRiskPriority } from "@/lib/contract/types";
import type { ReconciliationStatus } from "@/lib/contract/promise-reconciliation";

export type ListingContractReviewSummary = {
  listingId: string; reviewedAt: string; clauseCount: number; highCount: number; mediumCount: number; lowCount: number;
  findings: { riskId: ContractRiskId; priority: ContractRiskPriority; clauseIndex: number; matchedPhrases: string[] }[];
  missingClauseIds: string[];
  reconciliationSummary: { topic: string; status: ReconciliationStatus; detail: string }[];
};

export type UserDecisionPreferences = {
  activeRecipeId?: string;
  activeRecipeName?: string;
  focusInspectionIds?: InspectionItemId[];
  focusSafetyIds?: (keyof SoloSafetyChecks)[];
  customChecklistReminders?: string[];
  selectedCityCode?: string;
  defaultCommuteDepartureTime?: string;
  housingFundMonthlyCap?: number;
  housingFundFullForPublicRental?: boolean;
  iitDeductionTier?: "none" | "1500" | "1100" | "800";
  iitMarginalTaxRate?: number;
  maxMonthlyCost?: number;
  availableCash?: number;
  maxCommuteMinutes?: number;
  requireCivilUtilities?: boolean;
  requireElevator?: boolean;
  excludeSublease?: boolean;
  commuteAggregationMode?: "single_primary" | "dual_max" | "dual_sum";
  primaryAnchorId?: string;
  /** G4: highest key-tag number ever assigned (monotonic). Derived guard value, 1..TAG_NO_MAX. */
  tagCounter?: number;
};
