"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { getListingCoverPhoto, getListingPhotoBlob, getListingPhotoThumbnailBlob } from "@/lib/storage/photos";
import { createCoverUrlCache } from "@/lib/keytag/cover-url-cache";
import { layoutWord } from "@/lib/keytag/layout-word";
import { Icon } from "@/components/ui/icon";
import { keytagCopy as copy, quickPasteIntakeCopy } from "@/content/zh-cn";
import type { Listing } from "@/types/listing";

export function makePortfolioCoverCache() {
  return createCoverUrlCache(async id => {
    const photo = await getListingCoverPhoto(id);
    if (!photo) return null;
    const data = await getListingPhotoThumbnailBlob(photo.id) ?? await getListingPhotoBlob(photo.id);
    return data?.blob ?? null;
  });
}
export type PortfolioCoverCache = ReturnType<typeof makePortfolioCoverCache>;

export function ListingCover({ listing, cache }: { listing: Listing; cache: PortfolioCoverCache }) {
  const [url, setUrl] = useState(() => cache.peek(listing.id));
  const [loaded, setLoaded] = useState<string>();
  useEffect(() => {
    let active = true;
    void cache.get(listing.id).then(result => { if (active) setUrl(result); });
    return () => { active = false; };
  }, [cache, listing.id]);
  const word = layoutWord(listing.layout);
  const facts = [listing.area && listing.area + "㎡", listing.rentalType && quickPasteIntakeCopy[listing.rentalType]].filter(Boolean);
  const placeholder = !url || loaded !== url;
  return <div className="kt-cover" aria-hidden="true" data-placeholder={placeholder || undefined}>
    <Icon name="plan" className="kt-cover-plan" />
    <div className="kt-cover-type"><span className={word ? "kt-digits" : ""}>{word?.text ?? (listing.layout || copy.layoutMissing)}</span><small>{facts.join(" · ")}</small></div>
    {placeholder && <span className="kt-cover-hint">{copy.planHint}</span>}
    {url && <Image unoptimized fill src={url} alt="" onLoad={() => setLoaded(url)} className={loaded === url ? "is-loaded" : ""} />}
  </div>;
}
