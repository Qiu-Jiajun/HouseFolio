"use client";
import { useRecipePreferences } from "@/components/settings-packs-panel";
import { SoloSafetyChecklist } from "@/components/humanitarian-aid-panels";
import { normalizeSoloSafetyChecks, type SoloSafetyChecks } from "@/lib/viewing/china-safety";
import { DiscreetToggle } from "../app-nav";
import { contactDraft, ViewingContactFields } from "../listing-viewing-record-panel";
import { AntiDepositPressureCard, FormaldehydeCheckCard, SharedHousingCard } from "@/components/china-safety-cards";
import type { FormaldehydeChecks, SharedHousingChecks } from "@/lib/viewing/china-safety";
import { normalizeFormaldehydeChecks, normalizeSharedHousingChecks } from "@/lib/viewing/china-safety";
import { InspectionLauncher } from "@/components/fullscreen-inspection-modal";

import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { type FormEvent, useId, useState } from "react";
import { ListingCardCoverPhoto } from "@/components/listing-card-cover-photo";
import { getRentalTermTags, fieldCopy, zhCN, uiCopy } from "@/content/zh-cn";
import { calculateChinaNetCost } from "@/lib/algorithm/china-finance";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { getAllClientListings, getViewingDrawerVersion } from "@/lib/local-store/listing-lookup";
import { loadListingRatings } from "@/lib/local-store/listing-notes";
import { isListingViewed, updateViewingState } from "@/lib/local-store/viewing-state";
import { inspectionItemIds, type InspectionChecks } from "@/lib/viewing/inspection-checklist";
import { ListingInspectionChecklist } from "@/components/listing-inspection-checklist";
import { useLocalEditor } from "@/components/use-local-editor";
import { LocalEditConflict } from "@/components/local-edit-conflict";
import { localEditCopy } from "@/content/zh-cn";
import { getListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import type { Listing, ListingStatus } from "@/types/listing";
import type { ListingSubjectiveRatings } from "@/types/listing-note";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { toOptionalRating } from "@/lib/viewing/viewing-log-grouping";
import { ViewingStatusPicker } from "./status-picker";
import { RatingSelect, ReadOnlyRatings } from "@/components/viewing-log/rating-control";

const copy = zhCN.viewingLog;

export function useViewingDrawer(listings: Listing[], recordByListingId: Map<string, ListingViewingRecord>, refreshData: () => void) {
  const router = useRouter();
  const drawerTitleId = useId();
  const leaveTitleId = useId();
  const [leaveTarget, setLeaveTarget] = useState<"close" | "detail" | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [selectedRatings, setSelectedRatings] =
    useState<ListingSubjectiveRatings | null>(null);
  const [drawerStatus, setDrawerStatus] = useState<ListingStatus>("watching");
  const recipe = useRecipePreferences();
  const [solo, setSolo] = useState<SoloSafetyChecks>({});
  const [air,setAir] = useState<FormaldehydeChecks>({});
  const [shared,setShared] = useState<SharedHousingChecks>({});
  const [contacts, setContacts] = useState(() => contactDraft(null));
  const [inspectionChecks, setInspectionChecks] = useState<InspectionChecks>({});
  const [expectedRating, setExpectedRating] = useState("");
  const [overallRating, setOverallRating] = useState("");
  const [preVisitMemo, setPreVisitMemo] = useState("");
  const [postVisitImpression, setPostVisitImpression] = useState("");
  const [plannedViewingAt, setPlannedViewingAt] = useState("");
  const [viewedAt, setViewedAt] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  function fillDrawer(listing: Listing) {
    const record = getListingViewingRecord(listing.id);

    setSaveError("");
    setLeaveTarget(null);
    setSelectedListing(listing);
    setSelectedRatings(loadListingRatings(listing.id));
    setDrawerStatus(listing.status);
    setSolo(record?.soloSafetyChecks ?? {});
    setAir(record?.formaldehydeChecks ?? {}); setShared(record?.sharedHousingChecks ?? {});
    setContacts(contactDraft(record));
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
    if (selectedRecord?.viewedAt && !viewedAt && !window.confirm(fieldCopy.resetPrompt)) return false;
    setSaveError("");
    try {
      const savedStatus = updateViewingState(selectedListing, drawerStatus, {
        ...contacts, inspectionChecks, soloSafetyChecks: solo, formaldehydeChecks:air, sharedHousingChecks:shared,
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
  const upfront = drawerListing ? calculateChinaNetCost(drawerListing)?.fullInitialCashflow ?? drawerCost?.initialCashflow : undefined;
  const drawerTerms = drawerListing ? getRentalTermTags(drawerListing, "all") : [];

  const isDirty =
    Boolean(selectedListing) &&
    (inspectionItemIds.some(id => (inspectionChecks[id] ?? "na") !== (selectedRecord?.inspectionChecks?.[id] ?? "na")) ||
      JSON.stringify(normalizeSoloSafetyChecks(solo)) !== JSON.stringify(selectedRecord?.soloSafetyChecks) ||
      JSON.stringify(normalizeFormaldehydeChecks(air)) !== JSON.stringify(selectedRecord?.formaldehydeChecks) ||
      JSON.stringify(normalizeSharedHousingChecks(shared)) !== JSON.stringify(selectedRecord?.sharedHousingChecks) ||
      JSON.stringify(contacts) !== JSON.stringify(contactDraft(selectedRecord)) ||
      drawerStatus !== selectedListing?.status ||
      expectedRating !== (selectedRecord?.expectedRating?.toString() ?? "") ||
      overallRating !== (selectedRecord?.overallRating?.toString() ?? "") ||
      preVisitMemo !== (selectedRecord?.preVisitMemo ?? "") ||
      postVisitImpression !== (selectedRecord?.postVisitImpression ?? "") ||
      plannedViewingAt !== (selectedRecord?.plannedViewingAt ?? "") ||
      viewedAt !== (selectedRecord?.viewedAt ?? ""));

  const drawer = (
    <>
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
            <div className="grid shrink-0 gap-2">
              <DiscreetToggle />
              <button type="button" onClick={() => requestLeave("close")} className="hf-button">
                {copy.drawer.close}
              </button>
            </div>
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
                {zhCN.rentalTerms.monthlySummary(drawerCost.effectiveMonthlyCost)}
              </p>
            )}
            {drawerCost && (
              <p className="mt-1 text-sm">{zhCN.rentalTerms.upfrontSummary(upfront)}</p>
            )}
            {drawerTerms.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {drawerTerms.map((tag) => (
                  <li key={tag} className="rounded-full bg-[#f0eee5] px-2 py-1 text-xs text-[#57594a]">{tag}</li>
                ))}
              </ul>
            )}
          </div>

          <InspectionLauncher listingId={selectedListing.id} title={selectedListing.title} />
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
            <ViewingStatusPicker listing={drawerListing ?? selectedListing} record={selectedRecord}
              onSaved={status => {
                setDrawerStatus(status);
                setSelectedListing({ ...selectedListing, status });
                setViewedAt(getListingViewingRecord(selectedListing.id)?.viewedAt ?? "");
                editor.reset(getViewingDrawerVersion(selectedListing.id));
              }} />

            <SoloSafetyChecklist value={solo} focusIds={recipe.focusSafetyIds} onChange={value => { setSolo(value); editor.markDirty(); setSavedMessage(""); }} />
            <FormaldehydeCheckCard value={air} onChange={value=>{setAir(value); editor.markDirty(); setSavedMessage("");}} />
            <SharedHousingCard defaultOpen={selectedListing.rentalType === "shared"} value={shared} onChange={value=>{setShared(value); editor.markDirty(); setSavedMessage("");}} />
            <AntiDepositPressureCard compact />
            <ViewingContactFields value={contacts} onChange={setContacts} />
            <ListingInspectionChecklist checks={inspectionChecks} onChange={setInspectionChecks}
              focusIds={recipe.focusInspectionIds} recipeName={recipe.activeRecipeName} customReminders={recipe.customChecklistReminders} />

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
  return { openDrawer, drawer };
}
