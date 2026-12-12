import renewal from "./community_auto_renewal_trap.json";
import utilities from "./community_utility_account_holdback.json";
import handover from "./community_pre_movein_rent_start.json";

export const RAW_COMMUNITY_CONTRACT_RULE_PACKS = [
  renewal,
  utilities,
  handover,
] as const;

export const COMMUNITY_CONTRACT_RULE_IDS = [
  "community_auto_renewal_trap",
  "community_utility_account_holdback",
  "community_pre_movein_rent_start",
] as const;
