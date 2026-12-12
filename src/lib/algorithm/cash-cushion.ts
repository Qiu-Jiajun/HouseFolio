import { aidCopy } from "@/content/zh-cn";

type CashInput = { initialCashflow: number; monthlyNetCost: number; availableCash: number };

export function evaluateCashCushion({ initialCashflow, monthlyNetCost, availableCash }: CashInput) {
  const remainingCash = availableCash - initialCashflow;
  const monthsOfRunway = monthlyNetCost > 0 ? remainingCash / monthlyNetCost : null;
  const level = remainingCash < Math.max(3000, monthlyNetCost) ? "danger"
    : remainingCash < 2 * monthlyNetCost ? "tight" : "safe";
  return { remainingCash, monthsOfRunway, level, rentLoanWarning: level === "safe" ? "" : aidCopy.loan } as const;
}
