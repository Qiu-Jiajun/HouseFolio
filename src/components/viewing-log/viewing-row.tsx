"use client";

import Link from "next/link";
import { ListingCardCoverPhoto } from "@/components/listing-card-cover-photo";
import { inspectionCopy, zhCN, uiCopy } from "@/content/zh-cn";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import { summarizeInspection } from "@/lib/viewing/inspection-checklist";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { type ViewingGroup, type ViewingLogRow, formatCommute, decisionBadgeClassName, getDecisionStatusLabel, getCardTimeState } from "@/lib/viewing/viewing-log-grouping";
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
  handleViewingGroupChange: (listing: Listing, record: ListingViewingRecord | null, group: ViewingGroup) => void;
  handleCardRatingChange: (listing: Listing, record: ListingViewingRecord | null, group: ViewingGroup, value?: number) => void;
  handleCardMemoChange: (listing: Listing, record: ListingViewingRecord | null, value?: string) => void;
};

export function ViewingRow({
  listing, record, group, openTimeListingId, setOpenTimeListingId, cardFeedback,
  onEdit, openDrawer, handleCardTimeChange, handleViewingGroupChange,
  handleCardRatingChange, handleCardMemoChange,
}: RowProps) {
  const decisionStatusLabel = getDecisionStatusLabel(listing);
  const timeState = getCardTimeState(record, group);
  const issues = summarizeInspection(record?.inspectionChecks).issueIds.length;

  return (
    <article
      className={[
        "hf-viewing-row relative",
        openTimeListingId === listing.id ? "z-40" : "z-0",
      ].join(" ")}
    >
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
        <h2 className="text-xl font-semibold leading-7 text-[#272318]">
          {listing.title}
        </h2>
        <p className="mt-1 text-sm text-[#6f665a]">
          {listing.district} / {listing.addressHint}
        </p>
        {issues > 0 && <p className="mt-1 text-sm font-semibold text-[#904620]">{inspectionCopy.issues(issues)}</p>}

        <p className="hf-muted mb-2 mt-3 text-xs">
          {uiCopy.quickSave}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <ViewingStatusPicker
            group={group}
            onChange={(nextGroup) =>
              handleViewingGroupChange(
                listing,
                record,
                nextGroup,
              )
            }
          />
          {decisionStatusLabel ? (
            <span
              className={[
                "rounded-full px-3 py-1 text-xs",
                decisionBadgeClassName(group),
              ].join(" ")}
            >
              {decisionStatusLabel}
            </span>
          ) : null}
          {group !== "rejected" ? (
            <ViewingRating
              group={group}
              record={record}
              onChange={(value) =>
                handleCardRatingChange(
                  listing,
                  record,
                  group,
                  value,
                )
              }
            />
          ) : null}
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
                {listing.rent === undefined ? "待补充" : zhCN.common.currencyCny + listing.rent}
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
