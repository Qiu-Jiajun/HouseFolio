import { aidCopy, inspectionCopy, recipeCopy as copy } from "@/content/zh-cn";
import { RAW_DECISION_RECIPES } from "@/data/packs/recipes";
import type { UserDecisionPreferences as Preferences } from "@/lib/core/decision-types";
import { soloSafetyChoices, type SoloSafetyChecks } from "@/lib/viewing/china-safety";
import { inspectionItemIds, type InspectionItemId } from "@/lib/viewing/inspection-checklist";
import { assertPackCompliance, isPackDate, isPackObject, isPackText } from "./compliance-guard";

export const RECIPE_FORMAT = "housefolio-recipe";
export const RECIPE_VERSION = 1;
const presetKeys = [
  "maxMonthlyCost", "maxCommuteMinutes", "requireCivilUtilities", "requireElevator", "excludeSublease",
  "commuteAggregationMode", "housingFundFullForPublicRental", "iitDeductionTier",
] as const;
const focusKeys = ["focusInspectionIds", "focusSafetyIds", "customChecklistReminders"] as const;
type Focus = Pick<Preferences, typeof focusKeys[number]>;
type Preset = Pick<Preferences, typeof presetKeys[number]>;
export type DecisionRecipe = Required<Focus> & {
  format: typeof RECIPE_FORMAT;
  recipeVersion: typeof RECIPE_VERSION;
  id: string;
  name: string;
  summary: string;
  tags: string[];
  preferencesPreset: Preset;
  lastVerifiedAt: string;
};

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error(copy.invalid);
}

const restricted = new Set([
  "listings", "photos", "workLocations", "contactName", "contactChannel", "contactPhoneOrWechat", "verbalPromises",
  "availableCash", "primaryAnchorId", "apiKey", "secretKey", "byok", "housefolio:byok-credentials", "contractText",
  "selectedCityCode", "defaultCommuteDepartureTime", "housingFundMonthlyCap", "iitMarginalTaxRate", "tagCounter",
]);

function rejectPersonalFields(value: unknown) {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (restricted.has(key)) throw new Error(copy.private);
    rejectPersonalFields(child);
  }
}

function checkContent(value: unknown) {
  try { assertPackCompliance(value, { checkLegalWording: true }); }
  catch { throw new Error(copy.private); }
}

function strings(value: unknown, max: number, length: number): string[] {
  check(Array.isArray(value) && value.length <= max && value.every(item => isPackText(item) && item.length <= length));
  check(new Set(value).size === value.length);
  return [...value];
}

// Only inspect recipe fields here. Older backups and independent preferences stay untouched.
export function normalizeRecipeFocus(row: Record<string, unknown>) {
  const result: Focus & Pick<Preferences, "activeRecipeId" | "activeRecipeName"> = {};
  if (row.activeRecipeId !== undefined) {
    check(isPackText(row.activeRecipeId) && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(row.activeRecipeId));
    result.activeRecipeId = row.activeRecipeId;
  }
  if (row.activeRecipeName !== undefined) {
    check(isPackText(row.activeRecipeName) && row.activeRecipeName.length <= 60);
    result.activeRecipeName = row.activeRecipeName;
  }
  if (row.focusInspectionIds !== undefined) {
    const ids = strings(row.focusInspectionIds, inspectionItemIds.length, 64);
    check(ids.every((id): id is InspectionItemId => inspectionItemIds.some(key => key === id)));
    result.focusInspectionIds = ids;
  }
  if (row.focusSafetyIds !== undefined) {
    const ids = strings(row.focusSafetyIds, Object.keys(soloSafetyChoices).length, 64);
    check(ids.every((id): id is keyof SoloSafetyChecks => Object.hasOwn(soloSafetyChoices, id)));
    result.focusSafetyIds = ids;
  }
  if (row.customChecklistReminders !== undefined) {
    result.customChecklistReminders = strings(row.customChecklistReminders, 8, 100);
  }
  checkContent(result);
  return result;
}

function validatePreset(value: unknown): Preset {
  check(isPackObject(value) && Object.keys(value).every(key => presetKeys.some(field => field === key)));
  for (const [key, item] of Object.entries(value)) {
    if (key === "maxMonthlyCost" || key === "maxCommuteMinutes") {
      check(typeof item === "number" && Number.isFinite(item) && item >= 0 && item < 1e10);
    } else if (key === "commuteAggregationMode") {
      check(typeof item === "string" && Object.hasOwn(copy.modes, item));
    } else if (key === "iitDeductionTier") {
      check(typeof item === "string" && ["none", "1500", "1100", "800"].includes(item));
    } else check(typeof item === "boolean");
  }
  return { ...value };
}

const fields = ["format", "recipeVersion", "id", "name", "summary", "tags", "preferencesPreset", ...focusKeys, "lastVerifiedAt"];

export function parseDecisionRecipeJson(input: unknown): DecisionRecipe {
  let value = input;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { throw new Error(copy.invalid); }
  }
  rejectPersonalFields(value);
  check(isPackObject(value) && Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key)));
  checkContent(value);
  check(value.format === RECIPE_FORMAT && value.recipeVersion === RECIPE_VERSION && isPackDate(value.lastVerifiedAt));
  check(isPackText(value.summary) && value.summary.length <= 240 && isPackText(value.name) && isPackText(value.id));
  const focus = normalizeRecipeFocus({ ...value, activeRecipeName: value.name, activeRecipeId: value.id });
  check(focus.focusInspectionIds && focus.focusSafetyIds && focus.customChecklistReminders);
  return {
    format: RECIPE_FORMAT, recipeVersion: RECIPE_VERSION, id: value.id, name: value.name, summary: value.summary,
    tags: strings(value.tags, 8, 24), lastVerifiedAt: value.lastVerifiedAt,
    preferencesPreset: validatePreset(value.preferencesPreset),
    focusInspectionIds: focus.focusInspectionIds, focusSafetyIds: focus.focusSafetyIds,
    customChecklistReminders: focus.customChecklistReminders,
  };
}

export const BUILTIN_RECIPES: readonly DecisionRecipe[] = RAW_DECISION_RECIPES.map(parseDecisionRecipeJson);

export function buildPreferencesPatchFromRecipe(currentPrefs: Preferences, recipe: DecisionRecipe): Preferences {
  const valid = parseDecisionRecipeJson(recipe);
  const patch: Preferences = {
    ...valid.preferencesPreset, activeRecipeId: valid.id, activeRecipeName: valid.name,
    focusInspectionIds: valid.focusInspectionIds, focusSafetyIds: valid.focusSafetyIds,
    customChecklistReminders: valid.customChecklistReminders,
  };
  for (const key of presetKeys) if (currentPrefs[key] === patch[key]) delete patch[key];
  return patch;
}

type Field = keyof typeof copy.fields;
function describe(prefs: Preferences, field: Field): string {
  const value = prefs[field];
  if (value === undefined || (Array.isArray(value) && !value.length)) return copy.empty;
  if (typeof value === "boolean") return value ? copy.yes : copy.no;
  if (field === "focusInspectionIds") return prefs.focusInspectionIds!.map(id => inspectionCopy.items[id].title).join("、");
  if (field === "focusSafetyIds") return prefs.focusSafetyIds!.map(id => aidCopy.safety[id]).join("、");
  if (field === "customChecklistReminders") return prefs.customChecklistReminders!.join(" ");
  if (field === "commuteAggregationMode") return copy.modes[prefs.commuteAggregationMode!];
  if (field === "maxCommuteMinutes") return String(value) + copy.minutes;
  if (field === "maxMonthlyCost" || field === "iitDeductionTier") return value === "none" ? copy.none : String(value) + copy.cost;
  return String(value);
}

export function diffRecipeApplication(currentPrefs: Preferences, recipe: DecisionRecipe) {
  const patch = buildPreferencesPatchFromRecipe(currentPrefs, recipe);
  const changes: { field: string; label: string; before: string; after: string }[] = [];
  for (const field of [...presetKeys, "activeRecipeName", ...focusKeys] as const) {
    if (patch[field] === undefined) continue;
    const before = describe(currentPrefs, field);
    const after = describe(patch, field);
    if (before !== after) changes.push({ field, label: copy.fields[field], before, after });
  }
  return changes;
}

export function exportRecipeFromPreferences(prefs: Preferences, meta?: { name?: string; summary?: string }) {
  const preset = Object.fromEntries(presetKeys.filter(key => prefs[key] !== undefined).map(key => [key, prefs[key]]));
  return parseDecisionRecipeJson({
    format: RECIPE_FORMAT, recipeVersion: RECIPE_VERSION, id: "shared-recipe",
    name: meta?.name ?? copy.name, summary: meta?.summary ?? copy.summary, tags: [copy.tag],
    preferencesPreset: preset, focusInspectionIds: prefs.focusInspectionIds ?? [],
    focusSafetyIds: prefs.focusSafetyIds ?? [], customChecklistReminders: prefs.customChecklistReminders ?? [],
    lastVerifiedAt: "2026-12-12",
  });
}
