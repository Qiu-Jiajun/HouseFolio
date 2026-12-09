"use client";
import { extractTelHref } from "@/lib/local-store/listing-viewing-records";
import { localViewingCopy } from "@/content/zh-cn";
import { InspectionLauncher } from "@/components/fullscreen-inspection-modal";
import Link from "next/link";
import { fieldCopy, zhCN } from "@/content/zh-cn";
import { KeyTag } from "../ui/key-tag";
import { nowActions, viewingNowState } from "@/lib/keytag/viewing-now";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import type { ViewingLogRow } from "@/lib/viewing/viewing-log-grouping";
import type { Listing } from "@/types/listing";

const priority = ["onsite", "soon", "needsRecord", "today", "tomorrow"] as const;

export function ViewingNowCard({ rows, now, tags, openDrawer }: {
  rows: ViewingLogRow[]; now: Date; tags: Map<string, ListingTag>; openDrawer: (listing: Listing) => void;
}) {
  const candidates = rows.map(row => ({ row, state: viewingNowState({
    plannedViewingAt: row.record?.plannedViewingAt, viewed: isListingViewed(row.listing.status, row.record),
  }, now) }));
  for (const kind of priority) {
    const candidate = candidates.find(item => item.state.kind === kind);
    if (!candidate) continue;
    const { row: { listing, record }, state } = candidate;
    const detail = "/portfolio/" + encodeURIComponent(listing.id);
    const location = listing.locationRef;
    return <section className="hf-now mb-5 rounded-2xl p-5">
      <div className="flex items-center gap-3"><KeyTag small tag={tags.get(listing.id)!} />
        <span>{fieldCopy.now} · {fieldCopy.state[kind]}</span></div>
      <h2 className="my-3 text-2xl font-semibold">{listing.title}</h2>
      <p>{record?.plannedViewingAt?.replace("T", " ")} · {listing.addressHint || listing.district}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {nowActions(state, Boolean(location)).map(action => {
          const label = fieldCopy.actions[action];
          if (action === "navigate" && location) return <a key={action} className="hf-button min-h-11" target="_blank"
            rel="noreferrer" href={`https://uri.amap.com/marker?position=${location.longitude},${location.latitude}&name=${encodeURIComponent(location.label)}`}>{label}</a>;
          if (action === "checklist") return <InspectionLauncher key={action} listingId={listing.id} title={listing.title} label={label} />;
          if (action === "photo") return <Link className="hf-button min-h-11" key={action} href={detail + "#detail-photos"}>{label}</Link>;
          return <button className="hf-button min-h-11" key={action} onClick={() => openDrawer(listing)}>{label}</button>;
        })}
        {extractTelHref(record?.contactChannel) && <a className="hf-button min-h-11" href={extractTelHref(record?.contactChannel)!}>{localViewingCopy.call}</a>}
        <Link className="hf-button min-h-11" href={detail}>{zhCN.viewingLog.actions.viewDetail}</Link>
      </div>
    </section>;
  }
  return null;
}
