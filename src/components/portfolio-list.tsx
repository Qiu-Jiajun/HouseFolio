"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AddListingForm } from "./add-listing-form";
import { quickPasteIntakeCopy as intakeCopy } from "@/content/zh-cn";
import Link from "next/link";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { useRouter } from "next/navigation";
import { ListingDeleteConfirmationDialog } from "@/components/listing-delete-confirmation-dialog";
import { DecisionPreferencesEditor } from "./decision-preferences-editor";
import { decisionLabels } from "@/content/zh-cn";
import { ListingCard } from "@/components/listing-card";
import { portfolioCompareSelectionCopy, zhCN, uiCopy } from "@/content/zh-cn";
import {
  filterListings,
  type PortfolioFilters,
  sortListings,
  type ListingSortKey,
  type ListingStatusFilter,
} from "@/lib/algorithm/portfolio";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { deleteListingCompletely } from "@/lib/local-store/listing-deletion";
import { runLegacyMockListingCleanupOnce } from "@/lib/local-store/legacy-mock-cleanup";
import type { Listing } from "@/types/listing";

const statusOptions: {
  value: ListingStatusFilter;
  label: string;
}[] = [
  { value: "all", label: zhCN.portfolioList.statusOptions.all },
  { value: "draft", label: zhCN.portfolioList.statusOptions.draft },
  { value: "watching", label: zhCN.portfolioList.statusOptions.watching },
  { value: "visited", label: zhCN.portfolioList.statusOptions.visited },
  { value: "shortlisted", label: zhCN.portfolioList.statusOptions.shortlisted },
  { value: "rejected", label: zhCN.portfolioList.statusOptions.rejected },
];

const sortOptions: {
  value: ListingSortKey;
  label: string;
}[] = [
  {
    value: "createdAtDesc",
    label: zhCN.portfolioList.sortOptions.createdAtDesc,
  },
  { value: "rentAsc", label: zhCN.portfolioList.sortOptions.rentAsc },
  { value: "rentDesc", label: zhCN.portfolioList.sortOptions.rentDesc },
  { value: "commuteAsc", label: zhCN.portfolioList.sortOptions.commuteAsc },
  { value: "scoreDesc", label: zhCN.portfolioList.sortOptions.scoreDesc },
];

const maxCompareSelection = 4;
const minCompareSelection = 2;

export function PortfolioList() {
  const router = useRouter();
  const [quickOpen,setQuickOpen] = useState(false);
  const [listings, setListings] = useState<Listing[]>([]);
  const [matchesOnly, setMatchesOnly] = useState(false);
  const [criteria, setCriteria] = useState<PortfolioFilters>({});
  const filterCopy = zhCN.portfolioFilters;
  const districts = [...new Set(listings.map(listing => listing.district).filter(Boolean))].sort();
  function updateFilter(patch: PortfolioFilters) {
    setCriteria(current => ({ ...current, ...patch }));
  }
  const [sortKey, setSortKey] = useState<ListingSortKey>("createdAtDesc");
  const [selectedListingIds, setSelectedListingIds] = useState<string[]>([]);
  const [listingIdPendingDeletion, setListingIdPendingDeletion] = useState<
    string | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;

    async function loadListings() {
      try {
        await runLegacyMockListingCleanupOnce();
        if (isActive) setListings(getAllClientListings());
      } catch {
        if (isActive) setLoadError(uiCopy.loadError);
      } finally {
        if (isActive) setLoaded(true);
      }
    }

    void loadListings();
    const off = subscribeToListingChanges(() => setListings(getAllClientListings()));

    return () => {
      isActive = false;
      off();
    };
  }, [loadAttempt]);

  function refreshListings() {
    setListings(getAllClientListings());
  }

  const visibleListings = useMemo(() => {
    const filteredListings = filterListings(matchesOnly ? listings.filter(item => !item.vetoReasons?.length) : listings, criteria);
    return sortListings(filteredListings, sortKey);
  }, [listings, criteria, sortKey, matchesOnly]);

  const averageVisibleRent = useMemo(() => {
    const rents = visibleListings.flatMap(item => item.rent === undefined ? [] : [item.rent]);
    return rents.length ? Math.round(rents.reduce((sum, rent) => sum + rent, 0) / rents.length) : undefined;
  }, [visibleListings]);

  const shortlistedCount = useMemo(() => {
    return listings.filter((listing) => listing.status === "shortlisted")
      .length;
  }, [listings]);

  const selectedCount = selectedListingIds.length;
  const canCompare =
    selectedCount >= minCompareSelection &&
    selectedCount <= maxCompareSelection;

  function toggleCompareSelection(listingId: string) {
    setSelectedListingIds((current) => {
      if (current.includes(listingId)) {
        return current.filter((id) => id !== listingId);
      }

      if (current.length >= maxCompareSelection) {
        return current;
      }

      return [...current, listingId];
    });
  }

  function clearCompareSelection() {
    setSelectedListingIds([]);
  }

  function openDeleteDialog(listingId: string) {
    setDeleteError("");
    setListingIdPendingDeletion(listingId);
  }

  function closeDeleteDialog() {
    if (isDeleting) {
      return;
    }

    setListingIdPendingDeletion(null);
  }

  async function confirmDeleteListing() {
    if (!listingIdPendingDeletion || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setDeleteError("");

    try {
      await deleteListingCompletely(listingIdPendingDeletion);
      setSelectedListingIds((current) =>
        current.filter((id) => id !== listingIdPendingDeletion),
      );
      refreshListings();
      setListingIdPendingDeletion(null);
    } catch {
      setDeleteError(zhCN.listingDetailView.dangerZone.error);
    } finally {
      setIsDeleting(false);
    }
  }

  function goToCompare() {
    if (!canCompare) {
      return;
    }

    const ids = selectedListingIds
      .map((id) => encodeURIComponent(id))
      .join(",");
    router.push(`/compare?ids=${ids}`);
  }

  const compareHint =
    selectedCount === 0
      ? portfolioCompareSelectionCopy.hints.none
      : selectedCount === 1
        ? portfolioCompareSelectionCopy.hints.tooFew
        : selectedCount >= maxCompareSelection
          ? portfolioCompareSelectionCopy.hints.maxReached
          : portfolioCompareSelectionCopy.hints.ready;

  return (
    <>
      <div className="hf-page-heading">
        <div>
          <h1 className="hf-title">{uiCopy.portfolioTitle}</h1>
          <p className="hf-muted mt-2 hidden text-sm sm:block">
            {uiCopy.portfolioSubtitle}
          </p>
        </div>
        <Link
          href="/portfolio/new"
          className="hf-button hf-button-primary shrink-0"
        >
          <span aria-hidden="true">＋</span>
          {zhCN.portfolio.actions.addListing}
        </Link>
      </div>
      <div className="mb-4">
        <button type="button" className="hf-button mb-3" aria-expanded={quickOpen} onClick={()=>setQuickOpen(!quickOpen)}>
          {quickOpen ? intakeCopy.close : intakeCopy.heading}
        </button>
        {quickOpen && <AddListingForm compact />}
      </div>
      {!loaded ? (
        <div
          aria-busy="true"
          aria-label={uiCopy.loading}
          className="grid gap-5 lg:grid-cols-2"
        >
          <div className="hf-skeleton" />
          <div className="hf-skeleton" />
          <p role="status" className="sr-only">
            {uiCopy.loading}
          </p>
        </div>
      ) : loadError ? (
        <div className="hf-panel">
          <p role="alert" className="hf-error">
            {loadError}
          </p>
          <button
            className="hf-button mt-4"
            onClick={() => {
              setLoaded(false);
              setLoadError("");
              setLoadAttempt((v) => v + 1);
            }}
          >
            {uiCopy.retry}
          </button>
        </div>
      ) : listings.length === 0 ? (
        <div className="hf-panel grid items-center gap-8 sm:grid-cols-2">
          <Image
            src="/images/phase-8b/portfolio-hero-cat-nap.png"
            alt={uiCopy.emptyImage}
            width={840}
            height={560}
            className="w-full rounded-2xl"
          />
          <div className="py-4">
            <h2 className="text-2xl font-semibold">{uiCopy.emptyTitle}</h2>
            <p className="hf-muted mt-3 text-base leading-7">
              {uiCopy.emptyBody}
            </p>
            <Link
              href="/portfolio/new"
              className="hf-button hf-button-primary mt-6"
            >
              {zhCN.portfolioList.empty.action}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <details className="hf-panel mb-4"><summary>{decisionLabels.title}</summary><DecisionPreferencesEditor /></details>
          <div className="hf-panel mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label>{filterCopy.keyword}<input className="hf-field" type="search" placeholder={filterCopy.keywordHint}
              value={criteria.keyword ?? ""} onChange={e => updateFilter({ keyword: e.target.value })} /></label>
            <label>{filterCopy.budget}<input className="hf-field" type="number" min="0"
              value={criteria.maxMonthlyCost ?? ""} onChange={e => updateFilter({ maxMonthlyCost: e.target.value ? e.target.valueAsNumber : undefined })} /></label>
            <label>{filterCopy.district}<select className="hf-field" value={criteria.district ?? ""}
              onChange={e => updateFilter({ district: e.target.value })}>
              <option value="">{filterCopy.all}</option>{districts.map(d => <option key={d}>{d}</option>)}</select></label>
            <label>{filterCopy.rentalType}<select className="hf-field" value={criteria.rentalType ?? ""}
              onChange={e => updateFilter({ rentalType: e.target.value as PortfolioFilters["rentalType"] })}>
              <option value="">{filterCopy.all}</option><option value="entire">{filterCopy.entire}</option>
              <option value="shared">{filterCopy.shared}</option></select></label>
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-4">
              <label><input type="checkbox" checked={!!criteria.civilUtilities} onChange={e => updateFilter({ civilUtilities: e.target.checked })} /> {filterCopy.civil}</label>
              <label><input type="checkbox" checked={!!criteria.elevator} onChange={e => updateFilter({ elevator: e.target.checked })} /> {filterCopy.elevator}</label>
              <label><input type="checkbox" checked={matchesOnly} onChange={e => setMatchesOnly(e.target.checked)} /> {decisionLabels.only}</label>
              <button type="button" className="hf-button" onClick={() => { setCriteria({}); setMatchesOnly(false); }}>{filterCopy.clear}</button>
            </div>
          </div>
          <div className="hf-toolbar">
            <div className="hf-filters">
              <label>
                {zhCN.portfolioList.controls.filterByStatus}
                <select
                  className="hf-field"
                  value={criteria.status ?? "all"}
                  onChange={(event) =>
                    updateFilter({ status: event.target.value as ListingStatusFilter })
                  }
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {zhCN.portfolioList.controls.sortBy}
                <select
                  className="hf-field"
                  value={sortKey}
                  onChange={(event) =>
                    setSortKey(event.target.value as ListingSortKey)
                  }
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="hf-muted text-sm" role="status">
              {uiCopy.visible} {visibleListings.length} / {listings.length} ·{" "}
              {uiCopy.shortlisted} {shortlistedCount}
              {visibleListings.length > 0 ? (
                <span className="ml-3 hidden sm:inline">
                  {uiCopy.average} {averageVisibleRent === undefined ? "待补充" : "¥" + averageVisibleRent.toLocaleString("zh-CN")}
                </span>
              ) : null}
            </p>
          </div>
          {deleteError ? (
            <p role="alert" className="hf-error mb-4">
              {deleteError}
            </p>
          ) : null}
          {visibleListings.length === 0 ? (
            <div className="hf-panel py-12 text-center">
              <h2 className="text-xl font-semibold">{uiCopy.noResults}</h2>
              <p className="hf-muted mt-3">{uiCopy.noResultsBody}</p>
              <button
                className="hf-button mt-5"
                onClick={() => { setCriteria({}); setMatchesOnly(false); }}
              >
                {uiCopy.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid items-start gap-5 lg:grid-cols-2">
              {visibleListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  selectable
                  selected={selectedListingIds.includes(listing.id)}
                  selectionDisabled={
                    !selectedListingIds.includes(listing.id) &&
                    selectedCount >= maxCompareSelection
                  }
                  onToggleSelect={toggleCompareSelection}
                  onDelete={openDeleteDialog}
                  deleteDisabled={isDeleting}
                />
              ))}
            </div>
          )}
          {selectedCount > 0 ? (
            <div
              className="hf-compare-bar"
              aria-label={portfolioCompareSelectionCopy.title}
            >
              <div className="min-w-0 flex-1">
                <p className="mb-2 text-sm font-semibold" role="status">
                  {compareHint}
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedListingIds.map((id) => (
                    <button
                      key={id}
                      className="hf-button max-w-52 !px-3 !py-2 !text-xs"
                      aria-label={
                        uiCopy.removeSelection +
                        "：" +
                        listings.find((listing) => listing.id === id)?.title
                      }
                      onClick={() => toggleCompareSelection(id)}
                    >
                      <span className="truncate">
                        {listings.find((listing) => listing.id === id)?.title}
                      </span>
                      <span aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="hf-button"
                  onClick={clearCompareSelection}
                >
                  {portfolioCompareSelectionCopy.clearAction}
                </button>
                <button
                  type="button"
                  className="hf-button hf-button-primary"
                  disabled={!canCompare}
                  onClick={goToCompare}
                >
                  {portfolioCompareSelectionCopy.compareAction} ({selectedCount}
                  /4)
                </button>
              </div>
            </div>
          ) : (
            <p className="hf-muted mt-5 text-sm">
              {portfolioCompareSelectionCopy.hints.none}
            </p>
          )}
        </>
      )}
      <ListingDeleteConfirmationDialog
        isOpen={listingIdPendingDeletion !== null}
        isDeleting={isDeleting}
        onCancel={closeDeleteDialog}
        onConfirm={() => {
          void confirmDeleteListing();
        }}
      />
    </>
  );
}
