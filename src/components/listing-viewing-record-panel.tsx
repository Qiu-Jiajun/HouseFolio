"use client";
import { useRecipePreferences } from "@/components/settings-packs-panel";
import { SoloSafetyChecklist } from "@/components/humanitarian-aid-panels";
import { type SoloSafetyChecks } from "@/lib/viewing/china-safety";
import { AntiDepositPressureCard, FormaldehydeCheckCard, SharedHousingCard } from "@/components/china-safety-cards";
import type { FormaldehydeChecks, SharedHousingChecks } from "@/lib/viewing/china-safety";
import { InspectionLauncher } from "@/components/fullscreen-inspection-modal";

import { FormEvent, useEffect, useState } from "react";
import { ListingInspectionChecklist } from "./listing-inspection-checklist";
import { useLocalEditor } from "./use-local-editor";
import { LocalEditConflict } from "./local-edit-conflict";
import type { InspectionChecks } from "@/lib/viewing/inspection-checklist";
import { localViewingCopy, localEditCopy, zhCN, uiCopy } from "@/content/zh-cn";
import {
  getListingViewingRecord, contactLimits, extractTelHref,

} from "@/lib/local-store/listing-viewing-records";

import { isListingViewed, updateViewingState } from "@/lib/local-store/viewing-state";
import { findClientListingById } from "@/lib/local-store/listing-lookup";
import type { ListingStatus } from "@/types/listing";

type ListingViewingRecordPanelProps = {
  listingId: string;
  status: ListingStatus;
};

const copy = zhCN.listingViewingRecordPanel;
const ratingOptionValues = Array.from({ length: 5 }, (_, index) => index + 1);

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
      <span className="text-sm text-slate-300">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
      >
        <option value="">{copy.ratingEmpty}</option>
        {ratingOptionValues.map((option) => (
          <option key={option} value={option}>
            {option} / 5
          </option>
        ))}
      </select>
    </label>
  );
}

export function contactDraft(record: ReturnType<typeof getListingViewingRecord>) {
  return { contactName: record?.contactName ?? "", contactChannel: record?.contactChannel ?? "", verbalPromises: record?.verbalPromises ?? "" };
}
export function ViewingContactFields({ value, onChange }: {
  value: ReturnType<typeof contactDraft>; onChange: (next: ReturnType<typeof contactDraft>) => void;
}) {
  const phone = extractTelHref(value.contactChannel);
  return <fieldset className="space-y-3 rounded-2xl border p-4"><legend>{localViewingCopy.title}</legend>
    <p className="font-semibold">{localViewingCopy.privacy}</p>
    {(Object.keys(contactLimits) as (keyof typeof contactLimits)[]).map(key => {
      const props = { value: value[key], maxLength: contactLimits[key], className: "hf-field",
        onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, [key]: e.target.value }) };
      return <label key={key} className="block">{localViewingCopy.labels[key]}
        {key === "verbalPromises" ? <textarea rows={3} {...props} /> : <input {...props} />}</label>;
    })}
    {phone && <a href={phone} className="hf-button min-h-11">{localViewingCopy.call}</a>}
  </fieldset>;
}
export function ListingViewingRecordPanel({
  listingId, status,
}: ListingViewingRecordPanelProps) {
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
  const [saveError, setSaveError] = useState("");

  function version() {
    return JSON.stringify([findClientListingById(listingId)?.status, getListingViewingRecord(listingId)]);
  }
  function hydrate() {
      const record = getListingViewingRecord(listingId);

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
  const editor = useLocalEditor(version, hydrate);
  const { reset } = editor;
  useEffect(() => {
    const timer = window.setTimeout(() => { hydrate(); reset(version()); }, 0);
    return () => window.clearTimeout(timer);
    // Reload on navigation. Same-listing changes use the editor subscription.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId, reset]);

  function save(force = false) {
    if (!editor.canSave(force)) return;

    setSaveError("");
    try {
      const previous = getListingViewingRecord(listingId);
      updateViewingState({ id: listingId, status }, status, {
        ...contacts, inspectionChecks, soloSafetyChecks: solo, formaldehydeChecks: air, sharedHousingChecks: shared,
        expectedRating: toOptionalRating(expectedRating),
        overallRating: toOptionalRating(overallRating),
        preVisitMemo: preVisitMemo.trim() || undefined,
        postVisitImpression: postVisitImpression.trim() || undefined,
        plannedViewingAt: plannedViewingAt || undefined,
        viewedAt: viewedAt || undefined,
      }, Boolean(previous?.viewedAt && !viewedAt));
      editor.reset(version());
      setSavedMessage(copy.savedMessage);
    } catch {
      setSavedMessage("");
      setSaveError(uiCopy.saveError);
    }
  }

  return (
    <section
      className="hf-panel"
      onChange={() => {
        editor.markDirty();
        setSavedMessage("");
        setSaveError("");
      }}
    >
      <h2 className="text-xl font-semibold text-[#28291e]">{copy.title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        {copy.description}
      </p>

      {saveError ? (
        <p role="alert" className="hf-error mt-4">
          {saveError}
        </p>
      ) : null}
      {savedMessage ? (
        <div
          role="status"
          className="mt-5 rounded-xl border border-emerald-900 bg-emerald-950 px-4 py-3 text-sm text-emerald-200"
        >
          {savedMessage}
        </div>
      ) : null}

      {editor.conflict && <LocalEditConflict reload={editor.refresh} overwrite={() => save(true)} />}
      {!viewedAt && isListingViewed(status, getListingViewingRecord(listingId)) && <p>{localEditCopy.unknownVisit}</p>}
      <form onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save(); }} className="mt-6 space-y-5">
        <div className="grid gap-5 md:grid-cols-2">
          <RatingSelect
            label={copy.fields.expectedRating}
            value={expectedRating}
            onChange={setExpectedRating}
          />
          <RatingSelect
            label={copy.fields.overallRating}
            value={overallRating}
            onChange={setOverallRating}
          />
        </div>

        <label className="block">
          <span className="text-sm text-slate-300">
            {copy.fields.plannedViewingAt}
          </span>
          <input
            type="datetime-local"
            value={plannedViewingAt}
            onChange={(event) => setPlannedViewingAt(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">{copy.fields.viewedAt}</span>
          <input
            type="datetime-local"
            value={viewedAt}
            onChange={(event) => setViewedAt(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">
            {copy.fields.preVisitMemo}
          </span>
          <textarea
            value={preVisitMemo}
            onChange={(event) => setPreVisitMemo(event.target.value)}
            rows={4}
            placeholder={copy.placeholders.preVisitMemo}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm leading-6 text-white outline-none focus:border-slate-400"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">
            {copy.fields.postVisitImpression}
          </span>
          <textarea
            value={postVisitImpression}
            onChange={(event) => setPostVisitImpression(event.target.value)}
            rows={4}
            placeholder={copy.placeholders.postVisitImpression}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm leading-6 text-white outline-none focus:border-slate-400"
          />
        </label>

        <SoloSafetyChecklist value={solo} focusIds={recipe.focusSafetyIds} onChange={value => { setSolo(value); editor.markDirty(); setSavedMessage(""); }} />
        <FormaldehydeCheckCard value={air} onChange={value=>{setAir(value); editor.markDirty(); setSavedMessage("");}} />
            <SharedHousingCard defaultOpen={findClientListingById(listingId)?.rentalType === "shared"} value={shared} onChange={value=>{setShared(value); editor.markDirty(); setSavedMessage("");}} />
            <AntiDepositPressureCard />
            <ViewingContactFields value={contacts} onChange={setContacts} />
        <InspectionLauncher listingId={listingId} title={findClientListingById(listingId)?.title ?? ""} />
        <ListingInspectionChecklist checks={inspectionChecks} onChange={setInspectionChecks}
          focusIds={recipe.focusInspectionIds} recipeName={recipe.activeRecipeName} customReminders={recipe.customChecklistReminders} />

        <button
          type="submit"
          className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950 hover:bg-slate-200"
        >
          {copy.saveButton}
        </button>
      </form>
    </section>
  );
}
