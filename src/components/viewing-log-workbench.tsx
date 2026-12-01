"use client";

import { compareOptionalNumberAsc, compareOptionalNumberDesc } from "@/lib/algorithm/portfolio";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import {
  type FormEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { ListingCardCoverPhoto } from "@/components/listing-card-cover-photo";
import { getRentalTermTags, inspectionCopy, zhCN, uiCopy } from "@/content/zh-cn";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { getAllClientListings, getViewingDrawerVersion } from "@/lib/local-store/listing-lookup";
import { runLegacyMockListingCleanupOnce } from "@/lib/local-store/legacy-mock-cleanup";
import { loadListingRatings } from "@/lib/local-store/listing-notes";
import { currentLocalMinute, isListingViewed, updateViewingState } from "@/lib/local-store/viewing-state";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { inspectionItemIds, summarizeInspection, type InspectionChecks } from "@/lib/viewing/inspection-checklist";
import { ListingInspectionChecklist } from "./listing-inspection-checklist";
import { useLocalEditor } from "./use-local-editor";
import { LocalEditConflict } from "./local-edit-conflict";
import { localEditCopy } from "@/content/zh-cn";
import {
  getListingViewingRecord,
  getListingViewingRecords,
  saveListingViewingRecord,
} from "@/lib/local-store/listing-viewing-records";
import type { Listing, ListingStatus } from "@/types/listing";
import type { ListingSubjectiveRatings } from "@/types/listing-note";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";

type ViewingGroup = "pending" | "viewed" | "rejected";
type GroupFilter = "all" | ViewingGroup;
type SortKey = "createdAtDesc" | "rentAsc" | "rentDesc" | "viewedAtDesc";
type ViewingLogRow = {
  listing: Listing;
  record: ListingViewingRecord | null;
  group: ViewingGroup;
};

const copy = zhCN.viewingLog;
const statusText = zhCN.common.listingStatus;
const statusOptions: ListingStatus[] = [
  "draft",
  "watching",
  "visited",
  "shortlisted",
  "rejected",
];
const viewingGroupOptions: ViewingGroup[] = ["pending", "viewed", "rejected"];
const ratingOptionValues = Array.from({ length: 5 }, (_, index) => index + 1);

function toViewingGroup(
  listing: Listing,
  record: ListingViewingRecord | null,
): ViewingGroup {
  if (listing.status === "rejected") {
    return "rejected";
  }

  return isListingViewed(listing.status, record) ? "viewed" : "pending";
}

function formatRating(value: number | undefined): string {
  return typeof value === "number" ? `${value}/5` : zhCN.common.pending;
}

function formatCommute(listing: Listing): string {
  return typeof listing.commuteMinutes === "number"
    ? `${listing.commuteMinutes}${zhCN.common.minute}`
    : zhCN.common.pending;
}

function toOptionalRating(value: string): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) &&
    parsed >= 1 &&
    parsed <= 5 &&
    Number.isInteger(parsed)
    ? parsed
    : undefined;
}

function getCardMemoValue(viewed: boolean, record: ListingViewingRecord | null): string {
  if (!record) {
    return "";
  }

  if (viewed) {
    return record.postVisitImpression ?? "";
  }

  return record.preVisitMemo ?? "";
}

function groupAccentClassName(group: ViewingGroup): string {
  if (group === "viewed") return "text-[#3f5632]";
  if (group === "rejected") return "text-[#72584d]";
  return "text-[#735722]";
}

function groupBadgeClassName(group: ViewingGroup): string {
  if (group === "viewed") {
    return "bg-[#52673d] text-[#fffaf2]";
  }

  if (group === "rejected") {
    return "bg-[#876252] text-[#fffaf2]";
  }

  return "bg-[#806525] text-[#fffaf2]";
}

function decisionBadgeClassName(group: ViewingGroup): string {
  if (group === "viewed") {
    return "bg-white/80 text-[#51623c]";
  }

  if (group === "rejected") {
    return "bg-white/75 text-[#72584d]";
  }

  return "bg-white/80 text-[#7a4f61]";
}

function getDecisionStatusLabel(listing: Listing): string | null {
  if (listing.status === "visited" || listing.status === "rejected") {
    return null;
  }

  return statusText[listing.status];
}

function formatDateTime(value: string | undefined, emptyLabel: string): string {
  return value ? value.replace("T", " ") : emptyLabel;
}

function getCardTimeState(
  record: ListingViewingRecord | null,
  group: ViewingGroup,
): {
  emptyLabel: string;
  field: "plannedViewingAt" | "viewedAt";
  label: string;
  value: string | undefined;
} {
  if (group === "viewed") {
    return {
      emptyLabel: localEditCopy.unknownVisit,
      field: "viewedAt",
      label: copy.card.actualViewedAt,
      value: record?.viewedAt,
    };
  }

  if (group === "rejected" && (record?.viewedAt || record?.viewedWithoutTime)) {
    return {
      emptyLabel: localEditCopy.unknownVisit,
      field: "viewedAt",
      label: copy.card.actualViewedAt,
      value: record.viewedAt,
    };
  }

  return {
    emptyLabel: copy.card.noPlannedViewingAt,
    field: "plannedViewingAt",
    label:
      group === "rejected"
        ? copy.card.originalPlannedViewingAt
        : copy.card.plannedViewingAt,
    value: record?.plannedViewingAt,
  };
}


function sortViewingLogRows(rows: ViewingLogRow[], sortKey: SortKey) {
  return [...rows].sort((a, b) => {
    if (sortKey === "rentAsc") {
      return compareOptionalNumberAsc(a.listing.rent, b.listing.rent);
    }

    if (sortKey === "rentDesc") {
      return compareOptionalNumberDesc(a.listing.rent, b.listing.rent);
    }

    if (sortKey === "viewedAtDesc") {
      return (b.record?.viewedAt ?? "").localeCompare(a.record?.viewedAt ?? "");
    }

    return b.listing.createdAt.localeCompare(a.listing.createdAt);
  });
}

function getGroupedRows(rows: ViewingLogRow[]): {
  group: ViewingGroup;
  rows: ViewingLogRow[];
}[] {
  const groupOrder: ViewingGroup[] = ["pending", "viewed", "rejected"];

  return groupOrder
    .map((group) => ({
      group,
      rows: rows.filter((row) => row.group === group),
    }))
    .filter((section) => section.rows.length > 0);
}

function StarRatingControl({
  label,
  value,
  onChange,
  icon,
  filledClassName,
  emptyClassName,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  icon: string;
  filledClassName: string;
  emptyClassName: string;
}) {
  const groupId = useId();
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 py-1">
      <span className="text-sm font-medium text-[#4c5130]">
        {label}: {formatRating(value)}
      </span>
      <div className="flex items-center" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((ratingValue) => (
          <label
            key={ratingValue}
            className="hf-rating-option relative grid h-11 w-11 cursor-pointer place-items-center rounded-lg text-2xl"
          >
            <input
              className="sr-only"
              type="radio"
              name={groupId}
              value={ratingValue}
              checked={value === ratingValue}
              onChange={() => onChange(ratingValue)}
              aria-label={label + " " + ratingValue + "/5"}
            />
            <span
              aria-hidden="true"
              className={
                (value ?? 0) >= ratingValue ? filledClassName : emptyClassName
              }
            >
              {icon}
            </span>
          </label>
        ))}
      </div>
      {value ? (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="min-h-11 px-2 text-xs text-[#6f665a] underline"
        >
          {copy.card.clearRating}
        </button>
      ) : null}
    </div>
  );
}

function ViewingRating({
  group,
  record,
  onChange,
}: {
  group: ViewingGroup;
  record: ListingViewingRecord | null;
  onChange: (value: number | undefined) => void;
}) {
  const showsOverall = group === "viewed" || Boolean(record?.viewedAt);
  const label = showsOverall
    ? copy.card.overallRating
    : copy.card.expectedRating;
  const value = showsOverall ? record?.overallRating : record?.expectedRating;
  const icon = showsOverall ? "★" : "♥";

  return (
    <StarRatingControl
      label={label}
      value={value}
      onChange={onChange}
      icon={icon}
      filledClassName={showsOverall ? "text-[#d9a441]" : "text-[#806525]"}
      emptyClassName={showsOverall ? "text-[#d6cfc2]" : "text-[#d8d3c2]"}
    />
  );
}

function ViewingTimeControl({
  emptyLabel,
  label,
  value,
  onChange,
  onOpenChange,
}: {
  emptyLabel: string;
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  onOpenChange?: (isOpen: boolean) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const initialDateTime = value ?? currentLocalMinute();
  const [draftDate, setDraftDate] = useState(initialDateTime.slice(0, 10));
  const [draftTime, setDraftTime] = useState(initialDateTime.slice(11, 16));

  function openPicker() {
    const nextDateTime = value ?? currentLocalMinute();

    setDraftDate(nextDateTime.slice(0, 10));
    setDraftTime(nextDateTime.slice(11, 16));
    setIsOpen(true);
    onOpenChange?.(true);
  }

  function applyPickerValue() {
    if (draftDate && draftTime) {
      onChange(`${draftDate}T${draftTime}`);
      setIsOpen(false);
      onOpenChange?.(false);
    }
  }

  function closePicker() {
    setIsOpen(false);
    onOpenChange?.(false);
  }
  const titleId = useId();
  return (
    <div>
      <button
        type="button"
        onClick={openPicker}
        className="hf-field !text-left"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className="hf-muted block text-xs">{label}</span>
        <span className="mt-1 block">{formatDateTime(value, emptyLabel)}</span>
      </button>
      <Modal open={isOpen} titleId={titleId} onClose={closePicker}>
        <h2 id={titleId} className="text-xl font-semibold">
          {label}
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            {copy.card.viewedAtDateLabel}
            <input
              type="date"
              value={draftDate}
              onChange={(event) => setDraftDate(event.target.value)}
              className="hf-field mt-2"
            />
          </label>
          <label className="text-sm">
            {copy.card.viewedAtTimeLabel}
            <input
              type="time"
              value={draftTime}
              onChange={(event) => setDraftTime(event.target.value)}
              step="60"
              className="hf-field mt-2"
            />
          </label>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={applyPickerValue}
            disabled={!draftDate || !draftTime}
            className="hf-button hf-button-primary"
          >
            {copy.card.applyViewedAt}
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              closePicker();
            }}
            className="hf-button"
          >
            {copy.card.clearViewedAt}
          </button>
          <button type="button" onClick={closePicker} className="hf-button">
            {copy.drawer.close}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function ViewingStatusPicker({
  group,
  onChange,
}: {
  group: ViewingGroup;
  onChange: (group: ViewingGroup) => void;
}) {
  return (
    <label className="inline-flex">
      <span className="sr-only">{copy.card.statusPickerLabel}</span>
      <select
        value={group}
        onChange={(event) => onChange(event.target.value as ViewingGroup)}
        className={
          "min-h-11 rounded-full border border-[#d8cdbc] px-3 text-sm font-medium " +
          groupBadgeClassName(group)
        }
      >
        {viewingGroupOptions.map((option) => (
          <option key={option} value={option}>
            {copy.groupLabels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}

function CardMemoControl({
  viewed,
  record,
  onChange,
  onEdit,
}: {
  record: ListingViewingRecord | null;
  viewed: boolean;
  onEdit: () => void;
  onChange: (value: string | undefined) => void;
}) {
  const savedValue = getCardMemoValue(viewed, record);
  const [value, setValue] = useState(savedValue);
  const [isExpanded, setIsExpanded] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const source = JSON.stringify([viewed, savedValue]);
  const [base, setBase] = useState({ source, value: savedValue });
  const dirty = value !== base.value;
  const conflict = source !== base.source && dirty;
  if (source !== base.source && !dirty) {
    setBase({ source, value: savedValue });
    setValue(savedValue);
  }
  function resetToCurrent() {
    setValue(savedValue);
    setBase({ source, value: savedValue });
  }
  function saveMemo() {
    const trimmed = value.trim();
    if (trimmed !== savedValue) onChange(trimmed || undefined);
    setBase({ source: JSON.stringify([viewed, trimmed]), value: trimmed });
    setValue(trimmed);
  }

  useEffect(() => {
    const textarea = textareaRef.current;

    if (!textarea) {
      return;
    }

    textarea.style.height = isExpanded ? "auto" : "4.5rem";

    if (isExpanded) {
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [isExpanded, value]);

  return (
    <div className="block rounded-2xl border border-[#eadfcd] bg-white/85 p-4 transition focus-within:border-[#d8cdbc]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#6f665a]">
          {copy.card.recordSummary}
        </span>
        <button
          type="button"
          onClick={() => setIsExpanded((current) => !current)}
          className="rounded-full border border-[#d8cdbc] bg-[#fffaf2] min-h-11 px-3 py-1 text-xs font-medium text-[#6a5f50] transition hover:bg-[#f4eadb]"
          aria-expanded={isExpanded}
        >
          {isExpanded ? copy.card.collapseMemo : copy.card.expandMemo}
        </button>
      </div>
      <textarea
        ref={textareaRef}
        aria-label={copy.card.recordSummary}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          onEdit();
        }}
        onClick={() => setIsExpanded(true)}
        onFocus={() => setIsExpanded(true)}
        onBlur={() => {
          if (!conflict && dirty) saveMemo();
        }}
        rows={3}
        placeholder={copy.card.emptyMemo}
        className="mt-2 w-full resize-none overflow-hidden bg-transparent text-sm leading-6 text-[#514b40] outline-none placeholder:text-[#6f675c]"
      />
      {conflict && <LocalEditConflict reload={resetToCurrent} overwrite={saveMemo} />}
    </div>
  );
}

function RatingSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm text-[#5d584d]">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
      >
        <option value="">{copy.drawer.ratingEmpty}</option>
        {ratingOptionValues.map((option) => (
          <option key={option} value={option}>
            {option} / 5
          </option>
        ))}
      </select>
    </label>
  );
}

function ReadOnlyRatings({
  ratings,
}: {
  ratings: ListingSubjectiveRatings | null;
}) {
  return (
    <div className="rounded-2xl border border-[#e2d8ca] bg-[#fffaf2] p-4">
      <p className="text-sm font-medium text-[#282417]">
        {copy.drawer.subjectiveRatings.title}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-[#5f5a50]">
        <span>
          {copy.drawer.subjectiveRatings.light}:{" "}
          {ratings ? ratings.light : zhCN.common.pending}
        </span>
        <span>
          {copy.drawer.subjectiveRatings.quiet}:{" "}
          {ratings ? ratings.quiet : zhCN.common.pending}
        </span>
        <span>
          {copy.drawer.subjectiveRatings.decoration}:{" "}
          {ratings ? ratings.decoration : zhCN.common.pending}
        </span>
      </div>
    </div>
  );
}

export function ViewingLogWorkbench() {
  const router = useRouter();
  const drawerTitleId = useId();
  const leaveTitleId = useId();
  const [leaveTarget, setLeaveTarget] = useState<"close" | "detail" | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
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
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [selectedRatings, setSelectedRatings] =
    useState<ListingSubjectiveRatings | null>(null);
  const [drawerStatus, setDrawerStatus] = useState<ListingStatus>("watching");
  const [inspectionChecks, setInspectionChecks] = useState<InspectionChecks>({});
  const [expectedRating, setExpectedRating] = useState("");
  const [overallRating, setOverallRating] = useState("");
  const [preVisitMemo, setPreVisitMemo] = useState("");
  const [postVisitImpression, setPostVisitImpression] = useState("");
  const [plannedViewingAt, setPlannedViewingAt] = useState("");
  const [viewedAt, setViewedAt] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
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

  function fillDrawer(listing: Listing) {
    const record = getListingViewingRecord(listing.id);

    setSaveError("");
    setLeaveTarget(null);
    setSelectedListing(listing);
    setSelectedRatings(loadListingRatings(listing.id));
    setDrawerStatus(listing.status);
    setInspectionChecks(record?.inspectionChecks ?? {});
    setExpectedRating(record?.expectedRating?.toString() ?? "");
    setOverallRating(record?.overallRating?.toString() ?? "");
    setPreVisitMemo(record?.preVisitMemo ?? "");
    setPostVisitImpression(record?.postVisitImpression ?? "");
    setPlannedViewingAt(record?.plannedViewingAt ?? "");
    setViewedAt(record?.viewedAt ?? "");
    setSavedMessage("");
  }

  function completeLeave(target: "close" | "detail") {
    const id = selectedListing?.id;
    setLeaveTarget(null);
    setSelectedListing(null);
    setSavedMessage("");
    setSaveError("");
    if (target === "detail" && id)
      router.push("/portfolio/" + encodeURIComponent(id));
  }

  function requestLeave(target: "close" | "detail") {
    if (isDirty) setLeaveTarget(target);
    else completeLeave(target);
  }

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

  const editor = useLocalEditor(
    () => selectedListing ? getViewingDrawerVersion(selectedListing.id) : "",
    () => {
      const latest = getAllClientListings().find(item => item.id === selectedListing?.id);
      if (latest) fillDrawer(latest);
      else setSelectedListing(null);
    },
  );
  function openDrawer(listing: Listing) {
    fillDrawer(listing);
    editor.reset(getViewingDrawerVersion(listing.id));
  }
  function saveDrawer(force = false): boolean {
    if (!selectedListing || !editor.canSave(force)) return false;
    setSaveError("");
    try {
      const savedStatus = updateViewingState(selectedListing, drawerStatus, {
        inspectionChecks,
        expectedRating: toOptionalRating(expectedRating),
        overallRating: toOptionalRating(overallRating),
        preVisitMemo: preVisitMemo.trim() || undefined,
        postVisitImpression: postVisitImpression.trim() || undefined,
        plannedViewingAt: plannedViewingAt || undefined,
        ...(viewedAt ? { viewedAt } : {}),
      }, Boolean(selectedRecord?.viewedAt && !viewedAt));
      refreshData();
      setPreVisitMemo(preVisitMemo.trim());
      setPostVisitImpression(postVisitImpression.trim());
      setSavedMessage(uiCopy.saved);
      setSelectedListing({ ...selectedListing, status: savedStatus });
      setDrawerStatus(savedStatus);
      setViewedAt(getListingViewingRecord(selectedListing.id)?.viewedAt ?? "");
      editor.reset(getViewingDrawerVersion(selectedListing.id));
      return true;
    } catch {
      setSavedMessage("");
      setSaveError(uiCopy.saveError);
      return false;
    }
  }
  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveDrawer();
  }

  const selectedRecord = selectedListing
    ? (recordByListingId.get(selectedListing.id) ?? null)
    : null;
  const drawerListing = selectedListing && listings.find(item => item.id === selectedListing.id);
  const drawerCost = drawerListing ? calculateListingRealCost(drawerListing) : undefined;
  const drawerTerms = drawerListing ? getRentalTermTags(drawerListing, "all") : [];

  const isDirty =
    Boolean(selectedListing) &&
    (inspectionItemIds.some(id => (inspectionChecks[id] ?? "na") !== (selectedRecord?.inspectionChecks?.[id] ?? "na")) ||
      drawerStatus !== selectedListing?.status ||
      expectedRating !== (selectedRecord?.expectedRating?.toString() ?? "") ||
      overallRating !== (selectedRecord?.overallRating?.toString() ?? "") ||
      preVisitMemo !== (selectedRecord?.preVisitMemo ?? "") ||
      postVisitImpression !== (selectedRecord?.postVisitImpression ?? "") ||
      plannedViewingAt !== (selectedRecord?.plannedViewingAt ?? "") ||
      viewedAt !== (selectedRecord?.viewedAt ?? ""));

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
                {section.rows.map(({ listing, record, group }) => {
                  const decisionStatusLabel = getDecisionStatusLabel(listing);
                  const timeState = getCardTimeState(record, group);
                  const issues = summarizeInspection(record?.inspectionChecks).issueIds.length;

                  return (
                    <article
                      key={listing.id}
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
                            onEdit={() => setCardFeedback(null)}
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
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {selectedListing ? (
        <Modal
          open
          titleId={drawerTitleId}
          drawer
          onClose={() => requestLeave("close")}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm hf-muted">{copy.drawer.eyebrow}</p>
              <h2
                id={drawerTitleId}
                tabIndex={-1}
                data-modal-autofocus
                className="mt-2 text-2xl font-semibold text-[#242114]"
              >
                {selectedListing.title}
              </h2>
              <p className="mt-1 text-sm text-[#6f675c]">
                {[selectedListing.district, selectedListing.addressHint].filter(Boolean).join(" / ") || "位置待补充"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => requestLeave("close")}
              className="hf-button"
            >
              {copy.drawer.close}
            </button>
          </div>

          <p role="status" className="hf-feedback mb-4">
            {isDirty ? uiCopy.unsaved : savedMessage}
          </p>
          {editor.conflict && <LocalEditConflict reload={editor.refresh} overwrite={() => saveDrawer(true)} />}
          {saveError ? (
            <p role="alert" className="hf-error mb-4">
              {saveError}
            </p>
          ) : null}
          <div className="mb-5 rounded-2xl border border-[#e2d8ca] bg-white p-4">
            <ListingCardCoverPhoto
              listingId={selectedListing.id}
              title={selectedListing.title}
            />
            <p className="text-sm leading-6 text-[#6f675c]">
              {selectedRecord?.viewedAt
                ? copy.drawer.photoSummaryViewed + selectedRecord.viewedAt
                : isListingViewed(selectedListing.status, selectedRecord)
                  ? localEditCopy.unknownVisit
                  : selectedRecord?.plannedViewingAt
                    ? copy.drawer.photoSummaryPlanned + selectedRecord.plannedViewingAt
                    : copy.drawer.photoSummaryPending}
            </p>
            {drawerCost && (
              <p className="mt-2 text-sm font-medium text-[#526037]">
                {zhCN.rentalTerms.realMonthlyApprox} ¥{drawerCost.effectiveMonthlyCost.toLocaleString("zh-CN")}
              </p>
            )}
            {drawerCost?.initialCashflow !== undefined && (
              <p className="mt-1 text-sm">{zhCN.rentalTerms.upfrontApprox} ¥{drawerCost.initialCashflow.toLocaleString("zh-CN")}</p>
            )}
            {drawerTerms.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {drawerTerms.map((tag) => (
                  <li key={tag} className="rounded-full bg-[#f0eee5] px-2 py-1 text-xs text-[#57594a]">{tag}</li>
                ))}
              </ul>
            )}
          </div>

          <ReadOnlyRatings ratings={selectedRatings} />

          <form
            onSubmit={handleSave}
            onChange={() => {
              editor.markDirty();
              setSavedMessage("");
              setSaveError("");
            }}
            className="mt-5 space-y-5"
          >
            <label className="block">
              <span className="text-sm text-[#5d584d]">
                {copy.drawer.fields.status}
              </span>
              <select
                value={drawerStatus}
                onChange={(event) =>
                  setDrawerStatus(event.target.value as ListingStatus)
                }
                className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {statusText[status]}
                  </option>
                ))}
              </select>
            </label>

            <ListingInspectionChecklist checks={inspectionChecks} onChange={setInspectionChecks} />

            <div className="grid gap-5 md:grid-cols-2">
              <RatingSelect
                label={copy.drawer.fields.expectedRating}
                value={expectedRating}
                onChange={setExpectedRating}
              />
              <RatingSelect
                label={copy.drawer.fields.overallRating}
                value={overallRating}
                onChange={setOverallRating}
              />
            </div>

            <label className="block">
              <span className="text-sm text-[#5d584d]">
                {copy.drawer.fields.plannedViewingAt}
              </span>
              <input
                type="datetime-local"
                value={plannedViewingAt}
                onChange={(event) => setPlannedViewingAt(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
              />
            </label>

            <label className="block">
              <span className="text-sm text-[#5d584d]">
                {copy.drawer.fields.viewedAt}
              </span>
              <input
                type="datetime-local"
                value={viewedAt}
                onChange={(event) => setViewedAt(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
              />
            </label>

            <label className="block">
              <span className="text-sm text-[#5d584d]">
                {copy.drawer.fields.preVisitMemo}
              </span>
              <textarea
                value={preVisitMemo}
                onChange={(event) => setPreVisitMemo(event.target.value)}
                rows={4}
                placeholder={copy.drawer.placeholders.preVisitMemo}
                className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm leading-6 text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
              />
            </label>

            <label className="block">
              <span className="text-sm text-[#5d584d]">
                {copy.drawer.fields.postVisitImpression}
              </span>
              <textarea
                value={postVisitImpression}
                onChange={(event) => setPostVisitImpression(event.target.value)}
                rows={4}
                placeholder={copy.drawer.placeholders.postVisitImpression}
                className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm leading-6 text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
              />
            </label>

            <div className="hf-sticky-actions flex flex-wrap gap-3">
              <button type="submit" className="hf-button hf-button-primary">
                {copy.drawer.saveButton}
              </button>
              <button
                type="button"
                className="hf-button"
                onClick={() => requestLeave("detail")}
              >
                {copy.actions.viewDetail}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
      <Modal
        open={leaveTarget !== null}
        titleId={leaveTitleId}
        onClose={() => setLeaveTarget(null)}
      >
        <h2 id={leaveTitleId} className="text-xl font-semibold">
          {uiCopy.leaveTitle}
        </h2>
        <p className="hf-muted mt-3 leading-7">{uiCopy.leaveBody}</p>
        {saveError ? (
          <p className="hf-error mt-3" role="alert">
            {saveError}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            className="hf-button"
            autoFocus
            onClick={() => setLeaveTarget(null)}
          >
            {uiCopy.stay}
          </button>
          <button
            type="button"
            className="hf-button hf-button-danger"
            onClick={() => {
              if (leaveTarget) completeLeave(leaveTarget);
            }}
          >
            {uiCopy.discard}
          </button>
          <button
            type="button"
            className="hf-button hf-button-primary"
            onClick={() => {
              if (leaveTarget && saveDrawer()) completeLeave(leaveTarget);
            }}
          >
            {uiCopy.saveLeave}
          </button>
        </div>
      </Modal>
    </>
  );
}
