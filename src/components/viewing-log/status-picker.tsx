"use client";

import { zhCN } from "@/content/zh-cn";
import { type ViewingGroup, groupBadgeClassName } from "@/lib/viewing/viewing-log-grouping";

const copy = zhCN.viewingLog;
const viewingGroupOptions: ViewingGroup[] = ["pending", "viewed", "rejected"];

export function ViewingStatusPicker({
  group,
  onChange,
}: {
  group: ViewingGroup;
  onChange: (group: ViewingGroup) => void;
}) {
  return (
    <label className="inline-flex">
      <span className="sr-only">{copy.card.statusPickerLabel}</span>
      <select
        value={group}
        onChange={(event) => onChange(event.target.value as ViewingGroup)}
        className={
          "min-h-11 rounded-full border border-[#d8cdbc] px-3 text-sm font-medium " +
          groupBadgeClassName(group)
        }
      >
        {viewingGroupOptions.map((option) => (
          <option key={option} value={option}>
            {copy.groupLabels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}
