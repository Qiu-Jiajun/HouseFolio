"use client";
import { keytagCopy, fieldCopy, uiCopy } from "@/content/zh-cn";
import { deriveListingAxes, statusForDecision, type Decision } from "@/lib/keytag/listing-axes";
import { currentLocalMinute, updateViewingState } from "@/lib/local-store/viewing-state";
import { useToast } from "@/components/ui/toast";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";

type Props = {
  listing: Pick<Listing, "id" | "status">;
  record: ListingViewingRecord | null;
  onSaved?: (status: Listing["status"]) => void;
  readOnlyProgress?: boolean;
};

export function ViewingStatusPicker({ listing, record, onSaved, readOnlyProgress }: Props) {
  const toast = useToast();
  const { progress, decision } = deriveListingAxes(listing, record);
  function decide(next: Decision) {
    try {
      const status = updateViewingState(listing, statusForDecision(listing.status, next));
      onSaved?.(status);
      toast({ text: fieldCopy.decisions[next], actionLabel: fieldCopy.undo, onAction: () => {
        const restored = updateViewingState({ ...listing, status }, listing.status);
        if (restored === "visited" && !record?.viewedAt) {
          updateViewingState({ ...listing, status: restored }, restored, { viewedAt: undefined, viewedWithoutTime: true });
        }
        onSaved?.(restored);
      } });
    } catch { toast(uiCopy.saveError); }
  }
  function toggleViewed() {
    const viewed = progress === "viewed";
    if (viewed && !window.confirm(fieldCopy.resetPrompt)) return;
    try {
      const status = updateViewingState(listing, listing.status, viewed ? {} : { viewedAt: currentLocalMinute() }, viewed);
      onSaved?.(status);
      toast(uiCopy.saved);
    } catch { toast(uiCopy.saveError); }
  }
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2"><span>{progress === "viewed" ? "✓" : "◷"} {keytagCopy.progress[progress]}</span>
      {!readOnlyProgress && <button type="button" className="hf-button min-h-11" onClick={toggleViewed}>
        {progress === "viewed" ? fieldCopy.reset : fieldCopy.record}</button>}
    </div>
    <div className="flex flex-wrap gap-1" role="group" aria-label={fieldCopy.decision}>
      {(Object.keys(fieldCopy.decisions) as Decision[]).map(value => <button type="button" key={value}
        aria-pressed={decision === value} className="hf-button min-h-11 aria-pressed:font-bold" onClick={() => decide(value)}>
        {decision === value && "✓ "}{fieldCopy.decisions[value]}</button>)}
    </div>
  </div>;
}
