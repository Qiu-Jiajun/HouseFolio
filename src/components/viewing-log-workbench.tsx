"use client";

import { discreetCopy } from "@/content/zh-cn";
import { QuickTempListingModal } from "./quick-temp-listing-modal";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { fieldCopy, zhCN, uiCopy } from "@/content/zh-cn";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { runLegacyMockListingCleanupOnce } from "@/lib/local-store/legacy-mock-cleanup";
import { isListingViewed, updateViewingState } from "@/lib/local-store/viewing-state";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getListingViewingRecords, saveListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { type ViewingGroup, type GroupFilter, type SortKey, type ViewingLogRow, toViewingGroup, sortViewingLogRows, getGroupedRows } from "@/lib/viewing/viewing-log-grouping";
import { useViewingDrawer } from "@/components/viewing-log/viewing-drawer";
import { groupViewingAgenda } from "@/lib/keytag/viewing-agenda";
import { shouldCollapseUnscheduledBucket } from "@/lib/portfolio/scale-helpers";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { AntiDepositPressureCard } from "./china-safety-cards";
import { ViewingNowCard } from "./viewing-log/viewing-now-card";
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
  const [sortKey, setSortKey] = useState<SortKey>("planned");
  const [openTimeListingId, setOpenTimeListingId] = useState<string | null>(
    null,
  );

  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const tags = useMemo(() => getListingTagMap(listings), [listings]);
  function refreshData() {
    setListings(getAllClientListings());
    setRecords(getListingViewingRecords());
  }

  useEffect(() => {
    let isActive = true;

    async function loadViewingLogData() {
      try {
        await runLegacyMockListingCleanupOnce();
        if (isActive) { refreshData(); setLoadError(""); }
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
  }, [attempt]);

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
    value: number | undefined,
  ) {
    saveCard(listing.id, () => {
      const shouldSaveOverall = isListingViewed(listing.status, record);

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
    if (field === "viewedAt" && !value && !window.confirm(fieldCopy.resetPrompt)) return;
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

  const { openDrawer, drawer } = useViewingDrawer(listings, recordByListingId, refreshData);

  const pendingRows = listings.map(listing => {
    const record = recordByListingId.get(listing.id) ?? null;
    return { listing, record, plannedViewingAt: record?.plannedViewingAt, group: toViewingGroup(listing, record) };
  }).filter(row => row.group === "pending");
  const agenda = groupViewingAgenda(pendingRows, now);
  function renderRow(row: ViewingLogRow) {
    return <ViewingRow key={row.listing.id} {...row} tag={tags.get(row.listing.id)!}
      openTimeListingId={openTimeListingId} setOpenTimeListingId={setOpenTimeListingId}
      cardFeedback={cardFeedback} onEdit={() => setCardFeedback(null)}
      openDrawer={openDrawer} handleCardTimeChange={handleCardTimeChange}
      handleCardRatingChange={handleCardRatingChange} handleCardMemoChange={handleCardMemoChange} />;
  }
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

          <div className="flex flex-wrap gap-2"><QuickTempListingModal onCreated={()=>{setGroupFilter("all"); setNow(new Date());}} />
          <Link href="/portfolio/new" className="hf-button hf-button-primary">
            {copy.actions.addListing}
          </Link></div>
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
              <option value="planned">{fieldCopy.planned}</option>
              {copy.controls.sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <AntiDepositPressureCard compact />
      <span className="hf-covered">{discreetCopy.notes}</span>
      <ViewingNowCard rows={pendingRows} now={now} tags={tags} openDrawer={openDrawer} />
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
          {loadError} <button className="hf-button min-h-11" onClick={() => setAttempt(value => value + 1)}>{uiCopy.retry}</button>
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
          {groupedRows.map(section => section.group === "pending" ? (
            <div key="pending" className="space-y-5"><h2 className="text-xl font-semibold">{fieldCopy.agenda} · {section.rows.length}</h2>
              {agenda.map(bucket => {
                const rows = sortKey === "planned" ? bucket.rows : sortViewingLogRows(bucket.rows, sortKey);
                if (bucket.bucket === "unscheduled" && shouldCollapseUnscheduledBucket(rows.length)) {
                  return <details key={bucket.bucket} className="hf-scale-fold hf-unscheduled space-y-3">
                    <summary>{fieldCopy.unscheduledSummary(rows.length)}
                      <span className="hf-fold-closed">{fieldCopy.expandUnscheduled}</span>
                      <span className="hf-fold-open">{fieldCopy.collapseUnscheduled}</span>
                    </summary>
                    {rows.map(renderRow)}
                  </details>;
                }
                return <section key={bucket.bucket} className="space-y-3">
                  <h2 className="font-semibold">{fieldCopy.bucket[bucket.bucket]} · {rows.length}</h2>
                  {rows.map(renderRow)}
                </section>;
              })}
            </div>
          ) : <details key={section.group + groupFilter} open={groupFilter !== "all"} className="space-y-3">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">{copy.groupLabels[section.group]} · {section.rows.length}</summary>
            {section.rows.map(renderRow)}
          </details>)}
        </section>
      )}

      {drawer}
    </>
  );
}
