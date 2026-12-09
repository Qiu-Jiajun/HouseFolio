"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { zhCN, uiCopy } from "@/content/zh-cn";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { runLegacyMockListingCleanupOnce } from "@/lib/local-store/legacy-mock-cleanup";
import { currentLocalMinute, isListingViewed, updateViewingState } from "@/lib/local-store/viewing-state";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getListingViewingRecords, saveListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { type ViewingGroup, type GroupFilter, type SortKey, toViewingGroup, groupAccentClassName, sortViewingLogRows, getGroupedRows } from "@/lib/viewing/viewing-log-grouping";
import { useViewingDrawer } from "@/components/viewing-log/viewing-drawer";
import { ViewingRow } from "@/components/viewing-log/viewing-row";

const copy = zhCN.viewingLog;

export function ViewingLogWorkbench() {
  const [cardFeedback, setCardFeedback] = useState<{
    listingId: string;
    message: string;
    error: boolean;
  } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [listings, setListings] = useState<Listing[]>([]);
  const [records, setRecords] = useState<ListingViewingRecord[]>([]);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("createdAtDesc");
  const [openTimeListingId, setOpenTimeListingId] = useState<string | null>(
    null,
  );

  function refreshData() {
    setListings(getAllClientListings());
    setRecords(getListingViewingRecords());
  }

  useEffect(() => {
    let isActive = true;

    async function loadViewingLogData() {
      try {
        await runLegacyMockListingCleanupOnce();
        if (isActive) refreshData();
      } catch {
        if (isActive) setLoadError(uiCopy.loadError);
      } finally {
        if (isActive) setLoaded(true);
      }
    }

    void loadViewingLogData();
    const off = subscribeToListingChanges(refreshData);

    return () => {
      isActive = false;
      off();
    };
  }, []);

  const recordByListingId = useMemo(() => {
    return new Map(records.map((record) => [record.listingId, record]));
  }, [records]);

  const rows = useMemo(() => {
    const groupedRows = listings.map((listing) => {
      const record = recordByListingId.get(listing.id) ?? null;

      return {
        listing,
        record,
        group: toViewingGroup(listing, record),
      };
    });

    return sortViewingLogRows(
      groupedRows.filter(
        (row) => groupFilter === "all" || row.group === groupFilter,
      ),
      sortKey,
    );
  }, [groupFilter, listings, recordByListingId, sortKey]);

  const groupedRows = useMemo(() => getGroupedRows(rows), [rows]);

  const groupCounts = useMemo(() => {
    return listings.reduce(
      (counts, listing) => {
        const record = recordByListingId.get(listing.id) ?? null;
        const group = toViewingGroup(listing, record);

        return {
          ...counts,
          [group]: counts[group] + 1,
        };
      },
      { pending: 0, viewed: 0, rejected: 0 },
    );
  }, [listings, recordByListingId]);

  function saveCard(listingId: string, action: () => void) {
    try {
      action();
      refreshData();
      setCardFeedback({ listingId, message: uiCopy.saved, error: false });
    } catch {
      setCardFeedback({ listingId, message: uiCopy.saveError, error: true });
    }
  }

  function handleCardRatingChange(
    listing: Listing,
    record: ListingViewingRecord | null,
    group: ViewingGroup,
    value: number | undefined,
  ) {
    saveCard(listing.id, () => {
      const shouldSaveOverall = group === "viewed" || Boolean(record?.viewedAt);

      saveListingViewingRecord({
        listingId: listing.id,
        ...(shouldSaveOverall
          ? { overallRating: value }
          : { expectedRating: value }),
      });
    });
  }

  function handleCardTimeChange(
    listing: Listing,
    field: "plannedViewingAt" | "viewedAt",
    value: string | undefined,
  ) {
    saveCard(listing.id, () => {
      updateViewingState(listing, listing.status, { [field]: value }, field === "viewedAt" && !value);
    });
  }

  function handleCardMemoChange(
    listing: Listing,
    record: ListingViewingRecord | null,
    value: string | undefined,
  ) {
    saveCard(listing.id, () => {
      saveListingViewingRecord({
        listingId: listing.id,
        ...(isListingViewed(listing.status, record)
          ? { postVisitImpression: value }
          : { preVisitMemo: value }),
      });
    });
  }

  function handleViewingGroupChange(
    listing: Listing,
    record: ListingViewingRecord | null,
    nextGroup: ViewingGroup,
  ) {
    saveCard(listing.id, () => {
      if (nextGroup === "viewed") {
        updateViewingState(listing, listing.status === "shortlisted" ? "shortlisted" : "visited", {
          viewedAt: record?.viewedAt ?? currentLocalMinute(),
        });
      } else if (nextGroup === "pending") {
        const status = ["visited", "rejected"].includes(listing.status) ? "watching" : listing.status;
        updateViewingState(listing, status, {}, true);
      } else {
        updateViewingState(listing, "rejected");
      }
    });
  }

  const { openDrawer, drawer } = useViewingDrawer(listings, recordByListingId, refreshData);

  return (
    <>
      <section className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-sm font-medium hf-muted">{copy.eyebrow}</p>
            <h1 className="hf-title mt-2">{copy.title}</h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-[#6f675c]">
              {copy.description}
            </p>
          </div>

          <Link href="/portfolio/new" className="hf-button hf-button-primary">
            {copy.actions.addListing}
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm text-[#5d584d]">
              {copy.controls.filter}
            </span>
            <select
              value={groupFilter}
              onChange={(event) =>
                setGroupFilter(event.target.value as GroupFilter)
              }
              className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
            >
              {copy.controls.groupOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm text-[#5d584d]">{copy.controls.sort}</span>
            <select
              value={sortKey}
              onChange={(event) => setSortKey(event.target.value as SortKey)}
              className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
            >
              {copy.controls.sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="hf-viewing-summary">
        {copy.groups.map((group) => (
          <div
            key={group.value}
            className="flex items-center gap-3 rounded-full px-4 py-2"
          >
            <p className="text-sm text-[#6f665a]">{group.label}</p>
            <p className="text-lg font-semibold text-[#282417]">
              {groupCounts[group.value as ViewingGroup]}
            </p>
          </div>
        ))}
      </section>

      {!loaded ? (
        <div
          className="hf-skeleton"
          role="status"
          aria-label={uiCopy.loading}
        />
      ) : loadError ? (
        <p role="alert" className="hf-error">
          {loadError}
        </p>
      ) : rows.length === 0 ? (
        <section className="rounded-[2rem] border border-[#e3dacb] bg-[#fffaf2] p-8 text-center shadow-sm">
          <h2 className="text-2xl font-semibold text-[#282417]">
            {copy.empty.title}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-[#746c5f]">
            {copy.empty.description}
          </p>
          {listings.length === 0 ? (
            <Link
              className="hf-button hf-button-primary mt-5"
              href="/portfolio/new"
            >
              {uiCopy.viewingEmptyAction}
            </Link>
          ) : (
            <button
              className="hf-button mt-5"
              onClick={() => setGroupFilter("all")}
            >
              {uiCopy.clearGroup}
            </button>
          )}
        </section>
      ) : (
        <section className="space-y-6 overflow-visible">
          {groupedRows.map((section) => (
            <div
              key={section.group}
              className={[
                "overflow-visible py-2",
                groupAccentClassName(section.group),
              ].join(" ")}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">
                  {copy.groupLabels[section.group]}
                </h2>
                <span className="rounded-full bg-white/80 px-3 py-1 text-sm">
                  {copy.groupCountPrefix}
                  {section.rows.length}
                  {copy.groupCountSuffix}
                </span>
              </div>

              <div className="space-y-4 overflow-visible">
                {section.rows.map(row => (
                  <ViewingRow key={row.listing.id} {...row}
                    openTimeListingId={openTimeListingId} setOpenTimeListingId={setOpenTimeListingId}
                    cardFeedback={cardFeedback} onEdit={() => setCardFeedback(null)}
                    openDrawer={openDrawer} handleCardTimeChange={handleCardTimeChange}
                    handleViewingGroupChange={handleViewingGroupChange} handleCardRatingChange={handleCardRatingChange}
                    handleCardMemoChange={handleCardMemoChange}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {drawer}
    </>
  );
}
