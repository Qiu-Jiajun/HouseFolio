import { quickDefectCopy } from "@/content/zh-cn";
import { inspectionItemIds, type InspectionChecks, type InspectionItemId } from "./inspection-checklist";

export const QUICK_DEFECT_CHIPS = quickDefectCopy satisfies Record<InspectionItemId, readonly string[]>;

function marker(itemTitle: string, chip: string) {
  return "【" + itemTitle + "】" + chip;
}

export function hasDefectChip(impression: string | undefined, itemTitle: string, chip: string) {
  return (impression ?? "").split("\n").includes(marker(itemTitle, chip));
}

export function toggleDefectChipInImpression(impression: string | undefined, itemTitle: string, chip: string) {
  const label = marker(itemTitle, chip);
  if (!impression) return label;
  const lines = impression.split("\n");
  if (lines.includes(label)) return lines.filter(line => line !== label).join("\n");
  return impression + "\n" + label;
}

export function resolveNextInspectionIndex(checks: InspectionChecks, currentIndex: number) {
  const count = inspectionItemIds.length;
  for (let step = 1; step <= count; step++) {
    const index = (currentIndex + step) % count;
    const state = checks[inspectionItemIds[index]];
    if (!state || state === "na") return index;
  }
  return (currentIndex + 1) % count;
}
