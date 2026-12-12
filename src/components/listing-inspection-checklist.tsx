"use client";
import { packCopy } from "@/content/zh-cn";

import { useId } from "react";
import { inspectionCopy as copy } from "@/content/zh-cn";
import { inspectionItemIds, inspectionStates, summarizeInspection, type InspectionChecks, type InspectionItemId } from "@/lib/viewing/inspection-checklist";

export function ListingInspectionChecklist({ checks, onChange, focusIds, customReminders, recipeName }: {
  focusIds?: readonly InspectionItemId[];
  customReminders?: readonly string[];
  recipeName?: string;
  checks: InspectionChecks;
  onChange: (checks: InspectionChecks) => void;
}) {
  const groupId = useId();
  const { checked, issueIds } = summarizeInspection(checks);
  return (
    <section aria-labelledby={groupId} className="rounded-2xl border border-[#ddd2c0] p-4">
      <h3 id={groupId} className="text-lg font-semibold">{copy.title}</h3>
      <p aria-live="polite" className="mt-1 text-sm">{copy.summary(checked, issueIds.length)}</p>
      {(recipeName || !!customReminders?.length) && <aside className="hf-recipe-reminders">
        <strong>{recipeName || packCopy.reminders}</strong>
        {!!focusIds?.length && <p className="mt-1">
          <span className="hf-recipe-focus">{packCopy.focus}</span> {focusIds.map(id => copy.items[id].title).join("、")}
        </p>}
        {!!customReminders?.length && <ul>{customReminders.map(tip => <li key={tip}>{tip}</li>)}</ul>}
      </aside>}
      <div className="mt-3 divide-y divide-[#e2dfd2]">
        {inspectionItemIds.map(id => (
          <fieldset key={id} className="min-w-0 py-3">
            <legend className="float-left w-full font-medium">{copy.items[id].title}
              {focusIds?.includes(id) && <span className="hf-recipe-focus">{packCopy.focus}</span>}</legend>
            <p className="clear-both text-sm text-[#5d584d]">{copy.items[id].hint}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {inspectionStates.map(state => (
                <label key={state} className="cursor-pointer">
                  <input type="radio" name={groupId + id} value={state} className="peer sr-only"
                    checked={(checks[id] ?? "na") === state}
                    onChange={() => onChange({ ...checks, [id]: state })} />
                  <span className="inline-flex min-h-11 items-center rounded-full border px-3 text-sm peer-checked:bg-[#424d32] peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2">
                    {copy.states[state]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </section>
  );
}
