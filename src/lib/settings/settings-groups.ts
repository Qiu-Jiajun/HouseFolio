export type SettingsGroupId = "criteria" | "backup" | "tools" | "danger";

export const SETTINGS_GROUPS = [
  { id: "criteria", anchors: ["search", "anchors", "recipes", "city"] },
  { id: "backup", anchors: ["backup", "photos", "sync"] },
  { id: "tools", anchors: ["ai-connect", "byok"] },
  { id: "danger", anchors: ["danger"] },
] as const;

export function resolveSettingsGroupFromUrl(hash: string, syncCode?: string): SettingsGroupId {
  if (syncCode?.trim() || hash.startsWith("#k=")) return "backup";
  return SETTINGS_GROUPS.find(group => group.anchors.some(anchor => hash === "#" + anchor))?.id ?? "criteria";
}
