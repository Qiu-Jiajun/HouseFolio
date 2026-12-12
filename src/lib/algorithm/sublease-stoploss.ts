type ExitCosts = {
  monthlyRent: number;
  depositYuan: number;
  remainingMonths: number;
  breakPenaltyMonths: number;
  expectedVacancyDays: number;
  transferFeeYuan: number;
  monthlyCarryCost: number;
};

export function calculateSubleaseVsBreakLease(input: ExitCosts) {
  const { monthlyRent, depositYuan, remainingMonths, breakPenaltyMonths, expectedVacancyDays,
    transferFeeYuan, monthlyCarryCost } = input;
  // Compare alternative forfeiture terms, never count the same deposit twice.
  const breakLeaseLoss = Math.max(depositYuan, monthlyRent * breakPenaltyMonths);
  const monthlyLoss = monthlyRent + monthlyCarryCost;
  const termDays = remainingMonths * 30;
  const subleaseLoss = transferFeeYuan + monthlyLoss * Math.min(expectedVacancyDays, termDays) / 30;
  const difference = breakLeaseLoss - subleaseLoss;
  const betterOption = difference > 0 ? "sublease" : difference < 0 ? "break_lease" : "tie";
  const margin = breakLeaseLoss - transferFeeYuan;
  const crossing = monthlyLoss > 0 ? margin * 30 / monthlyLoss : null;
  const breakEvenVacancyDays = margin < 0 ? 0 : crossing !== null && crossing <= termDays ? crossing : null;
  return { breakLeaseLoss, subleaseLoss, betterOption, savingsYuan: Math.abs(difference), breakEvenVacancyDays } as const;
}
