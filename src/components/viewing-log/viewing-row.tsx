"use client";
import { extractTelHref } from "@/lib/local-store/listing-viewing-records";
import { localViewingCopy } from "@/content/zh-cn";
import { InspectionLauncher } from "@/components/fullscreen-inspection-modal";

import Link from "next/link";
import { ListingCardCoverPhoto } from "@/components/listing-card-cover-photo";
import { inspectionCopy, zhCN, uiCopy } from "@/content/zh-cn";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import { summarizeInspection } from "@/lib/viewing/inspection-checklist";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { type ViewingLogRow, formatCommute, getCardTimeState } from "@/lib/viewing/viewing-log-grouping";
import { KeyTag } from "@/components/ui/key-tag";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import { keytagCopy } from "@/content/zh-cn";
import { deriveListingAxes } from "@/lib/keytag/listing-axes";
import { ViewingRating } from "@/components/viewing-log/rating-control";
import { ViewingTimeControl } from "@/components/viewing-log/time-control";
import { ViewingStatusPicker } from "@/components/viewing-log/status-picker";
import { CardMemoControl } from "@/components/viewing-log/memo-control";

const copy = zhCN.viewingLog;

type RowProps = ViewingLogRow & {
  openTimeListingId: string | null;
  setOpenTimeListingId: (id: string | null) => void;
  cardFeedback: { listingId: string; message: string; error: boolean } | null;
  onEdit: () => void;
  openDrawer: (listing: Listing) => void;
  handleCardTimeChange: (listing: Listing, field: "plannedViewingAt" | "viewedAt", value?: string) => void;
  tag: ListingTag;
  handleCardRatingChange: (listing: Listing, record: ListingViewingRecord | null, value?: number) => void;
  handleCardMemoChange: (listing: Listing, record: ListingViewingRecord | null, value?: string) => void;
};

export function ViewingRow({
  listing, record, group, openTimeListingId, setOpenTimeListingId, cardFeedback,
  onEdit, openDrawer, handleCardTimeChange, tag,
  handleCardRatingChange, handleCardMemoChange,
}: RowProps) {
  const axes = deriveListingAxes(listing, record);
  const timeState = getCardTimeState(record, group);
  const issues = summarizeInspection(record?.inspectionChecks).issueIds.length;

  return (
    <article
      className={[
        "hf-viewing-row relative",
        openTimeListingId === listing.id ? "z-40" : "z-0",
      ].join(" ")}
    >
      <div className="flex flex-nowrap items-center gap-2 whitespace-nowrap md:col-span-full">
        <time className="tabular-nums">{timeState.value?.replace("T", " ").slice(5) ?? copy.card.noPlannedViewingAt}</time>
        <KeyTag small tag={tag} /><span>{axes.progress === "viewed" ? "✓" : "◷"} {keytagCopy.progress[axes.progress]}</span>
      </div>
      <div>
        <ListingCardCoverPhoto
          listingId={listing.id}
          title={listing.title}
        />
        <ViewingTimeControl
          emptyLabel={timeState.emptyLabel}
          label={timeState.label}
          value={timeState.value}
          onChange={(value) =>
            handleCardTimeChange(
              listing,
              timeState.field,
              value,
            )
          }
          onOpenChange={(isOpen) =>
            setOpenTimeListingId(isOpen ? listing.id : null)
          }
        />
      </div>

      <div className="min-w-0">
        <h3 className="text-xl font-semibold leading-7 text-[#272318]">
          {listing.title}
        </h3>
        <p className="mt-1 text-sm text-[#6f665a]">
          {listing.district} / {listing.addressHint}
        </p>
        {issues > 0 && <p className="mt-1 text-sm font-semibold text-[#904620]">{inspectionCopy.issues(issues)}</p>}

        <p className="hf-muted mb-2 mt-3 text-xs">
          {uiCopy.quickSave}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <ViewingStatusPicker listing={listing} record={record} />
          {(
            <ViewingRating
              group={axes.progress === "viewed" ? "viewed" : "pending"}
              record={record}
              onChange={(value) =>
                handleCardRatingChange(
                  listing,
                  record,
                  value,
                )
              }
            />
          )}
        </div>

        <div className="mt-5 grid gap-3 xl:grid-cols-[minmax(0,1fr)_10rem] lg:items-start">
          <CardMemoControl
            viewed={isListingViewed(listing.status, record)}
            onEdit={onEdit}
            record={record}
            onChange={(value) =>
              handleCardMemoChange(listing, record, value)
            }
          />
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
            <div className="rounded-2xl border border-[#eadfcd] bg-white/75 px-4 py-3">
              <p className="text-xs text-[#6f665a]">
                {copy.card.rent}
              </p>
              <p className="mt-1 text-base font-semibold leading-6 text-[#272318]">
                {listing.rent === undefined ? zhCN.common.pending : zhCN.common.currencyCny + listing.rent}
              </p>
            </div>
            <div className="rounded-2xl border border-[#eadfcd] bg-white/75 px-4 py-3">
              <p className="text-xs text-[#6f665a]">
                {copy.card.commute}
              </p>
              <p className="mt-1 text-base font-semibold leading-6 text-[#272318]">
                {formatCommute(listing)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap content-start gap-3 lg:flex-col">
        <button
          type="button"
          onClick={() => openDrawer(listing)}
          className="hf-button hf-button-primary"
        >
          {copy.actions.editRecord}
        </button>
        {extractTelHref(record?.contactChannel) && <a className="hf-button min-h-11" href={extractTelHref(record?.contactChannel)!}>{localViewingCopy.call}</a>}
        <InspectionLauncher listingId={listing.id} title={listing.title} />
        <Link
          href={`/portfolio/${listing.id}`}
          className="hf-button"
        >
          {copy.actions.viewDetail}
        </Link>
        {cardFeedback?.listingId === listing.id ? (
          <p
            role={cardFeedback.error ? "alert" : "status"}
            className={
              cardFeedback.error ? "hf-error" : "hf-feedback"
            }
          >
            {cardFeedback.message}
          </p>
        ) : null}
      </div>
    </article>
  );
}
