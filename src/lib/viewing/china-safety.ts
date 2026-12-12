import { aidCopy, chinaSafetyCopy as copy } from "@/content/zh-cn";

export const formaldehydeChoices = {
  firstLeaseAfterReno: ["yes","no","unknown"], ventilationMonths: ["under_3","3_to_6","over_6","unknown"],
  odorOrCheapBoard: ["obvious","slight","none","unknown"], cmaReportOrClause: ["has_cma","accepts_clause","refused","unknown"],
} as const;
export const sharedHousingChoices = {
  bathroomSharing: ["private","2_rooms","3_plus","unknown"], separateAcMeter: ["yes","no","unknown"],
  utilitySplitRule: ["equal","by_head","included","unclear"], cleaningRule: ["agency","rotation","none","unknown"],
  contractCounterparty: ["landlord_direct","brand_platform","sublet_roommate","unknown"],
} as const;
type Answers<T extends Record<string, readonly string[]>> = { [K in keyof T]?: T[K][number] };
export type FormaldehydeChecks = Answers<typeof formaldehydeChoices>;
export type SharedHousingChecks = Answers<typeof sharedHousingChoices> & { roommateProfile?: string };
export const ROOMMATE_PROFILE_MAX_CHARS = 120;

function readAnswers<T extends Record<string, readonly string[]>>(value: unknown, choices: T, withProfile = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const answers: Record<string, string> = {};
  for (const [key, v] of Object.entries(value)) {
    if (v === undefined) continue;
    if (key === "roommateProfile" && withProfile) {
      if (typeof v !== "string" || v.length > ROOMMATE_PROFILE_MAX_CHARS) return null;
      if (v.trim()) answers[key] = v.trim();
    } else {
      if (!Object.hasOwn(choices, key) || typeof v !== "string" || !choices[key].includes(v)) return null;
      answers[key] = v;
    }
  }
  return answers;
}
export function validateFormaldehydeChecks(value: unknown) { return readAnswers(value, formaldehydeChoices) !== null; }
export function validateSharedHousingChecks(value: unknown) { return readAnswers(value, sharedHousingChoices, true) !== null; }
export function normalizeFormaldehydeChecks(value: unknown): FormaldehydeChecks | undefined {
  const answers = readAnswers(value, formaldehydeChoices);
  return answers && Object.keys(answers).length ? answers : undefined;
}
export function normalizeSharedHousingChecks(value: unknown): SharedHousingChecks | undefined {
  const answers = readAnswers(value, sharedHousingChoices, true);
  return answers && Object.keys(answers).length ? answers : undefined;
}

export function evaluateFormaldehydeRisk(checks: FormaldehydeChecks = {}) {
  const answeredCount = Object.values(checks).filter(v => v !== undefined && v !== "unknown").length;
  const reasons: string[] = [];
  const first = checks.firstLeaseAfterReno === "yes";
  const recent = checks.ventilationMonths === "under_3";
  if (checks.odorOrCheapBoard === "obvious") reasons.push(copy.reasons.odor);
  if (checks.cmaReportOrClause === "refused") reasons.push(copy.reasons.refused);
  if (first && recent) reasons.push(copy.reasons.recent);
  if (reasons.length) return {level:"high" as const, answeredCount, reasons};
  if (first) reasons.push(copy.reasons.first);
  if (recent || checks.ventilationMonths === "3_to_6") reasons.push(copy.reasons.vent);
  if (checks.odorOrCheapBoard === "slight") reasons.push(copy.reasons.slight);
  const level = reasons.length ? "watch" : answeredCount >= 2 ? "low" : "unchecked";
  return {level, answeredCount, reasons} as const;
}
export function evaluateSharedHousingRisks(checks: SharedHousingChecks = {}) {
  const risks: string[] = [];
  if (checks.bathroomSharing === "3_plus") risks.push(copy.reasons.bath);
  if (checks.separateAcMeter === "no") risks.push(copy.reasons.meter);
  if (checks.utilitySplitRule === "unclear") risks.push(copy.reasons.split);
  if (checks.cleaningRule === "none") risks.push(copy.reasons.clean);
  if (checks.contractCounterparty === "sublet_roommate") risks.push(copy.reasons.sublet);
  return risks;
}

const choice = ["yes", "no", "unknown"] as const;
export const soloSafetyChoices = {
  lockCoreReplacement: choice, peepholeAndDoorStop: choice, windowLocksAndFloor: choice,
  nightLightingAndAccess: choice, counterpartyIdVerified: choice,
} as const;
export type SoloSafetyChecks = Answers<typeof soloSafetyChoices>;
export function validateSoloSafetyChecks(value: unknown) {
  return readAnswers(value, soloSafetyChoices) !== null;
}
export function normalizeSoloSafetyChecks(value: unknown): SoloSafetyChecks | undefined {
  const answers = readAnswers(value, soloSafetyChoices);
  return answers && Object.keys(answers).length ? answers : undefined;
}
export function evaluateSoloSafetyRisks(checks: SoloSafetyChecks = {}) {
  const keys = Object.keys(soloSafetyChoices) as (keyof SoloSafetyChecks)[];
  return keys.filter(key => checks[key] !== "yes").map(key => aidCopy.safety[key]);
}
