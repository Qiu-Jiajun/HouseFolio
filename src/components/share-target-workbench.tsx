"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { quickDraftCopy as copy, quickListingCopy, zhCN } from "@/content/zh-cn";
import { useSelectedCityCode } from "./use-selected-city";
import { useToast } from "./ui/toast";
import { tagLabel } from "@/lib/keytag/tag-numbers";
import { buildQuickTempListing } from "@/lib/intake/clone-listing";
import { parseListingTextLocal } from "@/lib/intake/local-parser";
import { buildNewListingShareHref, composeSharedListingText, type ShareTargetParams } from "@/lib/intake/share-target";
import { cacheOrStartCommute } from "@/lib/lbs/auto-commute";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getTagSummary } from "@/lib/local-store/listing-tags";
import { saveLocalListing } from "@/lib/local-store/listings";

export function ShareTargetWorkbench(params: ShareTargetParams) {
  const city = useSelectedCityCode();
  const next = useSyncExternalStore(subscribeToListingChanges, () => getTagSummary().next, () => 0);
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const shared = composeSharedListingText(params);
  const { draft } = parseListingTextLocal(shared, city);
  function save() {
    if (saving) return;
    setSaving(true); setError(false);
    try {
      const { communityQuery, ...fields } = draft;
      const listing = { ...buildQuickTempListing({...fields,community:communityQuery}), ...Object.fromEntries(Object.entries(fields).filter(([key,v])=>v !== undefined && key !== "extraHighlights")) };
      const saved = saveLocalListing(listing);
      if (!saved?.tagNo) throw new Error("save_failed");
      if (saved.addressHint || saved.locationRef) cacheOrStartCommute(saved);
      toast(copy.saved(tagLabel(saved.tagNo)));
      router.push("/portfolio/"+encodeURIComponent(saved.id));
    } catch { setError(true); setSaving(false); }
  }
  const tags = [draft.communityQuery, draft.rent && quickListingCopy.monthlyRent(draft.rent), draft.area && draft.area+"㎡",
    draft.layout, zhCN.addListingForm.sourcePlatformOptions[draft.sourcePlatform]];
  return <section className="hf-panel mx-auto grid max-w-2xl gap-4 p-5">
    <h1 className="hf-title">{shared ? copy.shareHeading : copy.emptyHeading}</h1>
    {shared ? <>
      <p>{copy.privacy}</p>
      <ul className="flex flex-wrap gap-2">{tags.filter(Boolean).map((v,i)=><li key={i} className="rounded-full border px-3 py-1">{v}</li>)}</ul>
      {next > 0 && <strong>{copy.next(tagLabel(next))}</strong>}
      {error && <p role="alert">{copy.failed}</p>}
      <button type="button" className="hf-button hf-button-primary min-h-11" disabled={saving} onClick={save}>{copy.save}</button>
      <Link className="hf-button min-h-11" href={buildNewListingShareHref(shared)}>{copy.full}</Link>
    </> : <><p>{copy.guide}</p><div className="flex flex-wrap gap-2"><Link className="hf-button min-h-11" href="/portfolio/new">{copy.add}</Link>
      <Link className="hf-button min-h-11" href="/portfolio">{copy.back}</Link></div></>}
  </section>;
}
