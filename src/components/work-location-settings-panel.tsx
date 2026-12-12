"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { LocationMapPicker } from "@/components/location-map-picker";
import {
  formatSuggestionValue,
  LocationSuggestionInput,
  type LocationSelection,
} from "@/components/location-suggestion-input";
import {
  locationMapPickerCopy,
  locationMapPrivacyCopy,
  zhCN,
  uiCopy,
} from "@/content/zh-cn";
import {
  addWorkLocation,
  deleteWorkLocation,
  loadWorkLocations,
} from "@/lib/local-store/work-locations";
import type { WorkLocation } from "@/types/work-location";

const hasAmapJsApiKey = Boolean(
  process.env.NEXT_PUBLIC_AMAP_JS_API_KEY?.trim(),
);

export function WorkLocationSettingsPanel() {
  const [workLocations, setWorkLocations] = useState<WorkLocation[]>([]);
  const [name, setName] = useState("");
  const [addressHint, setAddressHint] = useState("");
  const [locationRef, setLocationRef] = useState<WorkLocation["locationRef"]>();
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [locationPendingDeletion, setLocationPendingDeletion] =
    useState<WorkLocation | null>(null);
  const [isLocationMapPickerOpen, setIsLocationMapPickerOpen] = useState(false);
  const locationMapTriggerRef = useRef<HTMLButtonElement>(null);

  function handleLocationSelect(suggestion: LocationSelection & Pick<WorkLocation, "locationRef">) {
    setLocationRef(suggestion.locationRef);
    setAddressHint(formatSuggestionValue(suggestion));
  }

  function handleLocationMapPickerClose() {
    setIsLocationMapPickerOpen(false);
    window.requestAnimationFrame(() => {
      locationMapTriggerRef.current?.focus();
    });
  }

  function refreshWorkLocations() {
    setWorkLocations(loadWorkLocations());
  }

  useEffect(() => {
    const hydration = window.setTimeout(refreshWorkLocations, 0);
    const unsubscribe = subscribeToListingChanges(refreshWorkLocations);
    return () => {
      window.clearTimeout(hydration);
      unsubscribe();
    };
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!name.trim()) {
      setError(zhCN.workLocationSettingsPanel.errors.nameRequired);
      return;
    }

    if (!addressHint.trim()) {
      setError(zhCN.workLocationSettingsPanel.errors.addressHintRequired);
      return;
    }

    try {
      addWorkLocation({
        name: name.trim(),
        addressHint: addressHint.trim(),
        locationRef,
        note: note.trim() || undefined,
      });

      setLocationRef(undefined);
      setName("");
      setAddressHint("");
      setNote("");

      setMessage(zhCN.workLocationSettingsPanel.savedMessage);
    } catch {
      setError(uiCopy.saveError);
    }
  }

  function confirmDelete() {
    if (!locationPendingDeletion) {
      return;
    }

    deleteWorkLocation(locationPendingDeletion.id);
    setLocationPendingDeletion(null);

  }

  return (
    <section id="anchors" className="scroll-mt-20 rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-white">
          {zhCN.workLocationSettingsPanel.title}
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          {zhCN.workLocationSettingsPanel.description}
        </p>
      </div>

      <div className="mb-6 rounded-xl border border-amber-900 bg-amber-950/40 p-4">
        <p className="text-sm leading-6 text-amber-100">
          {zhCN.workLocationSettingsPanel.boundary}
        </p>
        <p className="mt-2 text-sm leading-6 text-amber-100">
          {locationMapPrivacyCopy.workLocation}
        </p>
      </div>

      {message ? (
        <div
          role="status"
          className="mb-5 rounded-xl border border-emerald-900 bg-emerald-950 px-4 py-3 text-sm text-emerald-200"
        >
          {message}
        </div>
      ) : null}

      {error ? (
        <div
          className="mb-5 rounded-xl border border-red-900 bg-red-950 px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        onChange={() => setMessage("")}
        className="grid gap-5 md:grid-cols-2"
      >
        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.workLocationSettingsPanel.form.name.label}
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={zhCN.workLocationSettingsPanel.form.name.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
        </label>

        <div className="block">
          <label
            htmlFor="work-location-address-hint"
            className="text-sm text-slate-300"
          >
            {zhCN.workLocationSettingsPanel.form.addressHint.label}
          </label>
          <LocationSuggestionInput
            id="work-location-address-hint"
            value={addressHint}
            onValueChange={value => { setAddressHint(value); setLocationRef(undefined); }}
            onSuggestionSelect={handleLocationSelect}
            placeholder={
              zhCN.workLocationSettingsPanel.form.addressHint.placeholder
            }
          />
          {hasAmapJsApiKey ? (
            <button
              ref={locationMapTriggerRef}
              type="button"
              onClick={() => setIsLocationMapPickerOpen(true)}
              className="mt-2 rounded-full border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              {locationMapPickerCopy.triggerLabel}
            </button>
          ) : null}
        </div>

        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">
            {zhCN.workLocationSettingsPanel.form.note.label}
          </span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            placeholder={zhCN.workLocationSettingsPanel.form.note.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm leading-6 text-white outline-none focus:border-slate-400"
          />
        </label>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950 hover:bg-slate-200"
          >
            {zhCN.workLocationSettingsPanel.form.save}
          </button>
        </div>
      </form>

      {hasAmapJsApiKey ? (
        <LocationMapPicker
          isOpen={isLocationMapPickerOpen}
          initialKeyword={addressHint}
          onSelect={handleLocationSelect}
          onClose={handleLocationMapPickerClose}
        />
      ) : null}

      <div className="mt-8">
        {workLocations.length === 0 ? (
          <p className="rounded-xl bg-slate-950 p-4 text-sm text-slate-500">
            {zhCN.workLocationSettingsPanel.empty}
          </p>
        ) : (
          <div className="grid gap-4">
            {workLocations.map((workLocation) => (
              <article
                key={workLocation.id}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      {workLocation.name}
                    </h3>
                    <p className="mt-2 text-sm text-slate-500">
                      {zhCN.workLocationSettingsPanel.cards.addressHint}
                    </p>
                    <p className="mt-1 text-sm text-slate-300">
                      {workLocation.addressHint}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLocationPendingDeletion(workLocation)}
                    className="min-h-11 rounded-full border border-red-900 px-4 py-2 text-sm font-medium text-red-200 hover:bg-red-950"
                  >
                    {zhCN.workLocationSettingsPanel.cards.delete}
                  </button>
                </div>

                {workLocation.note ? (
                  <div className="mt-4">
                    <p className="text-sm text-slate-500">
                      {zhCN.workLocationSettingsPanel.cards.note}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-slate-300">
                      {workLocation.note}
                    </p>
                  </div>
                ) : null}

                <p className="mt-4 text-xs text-slate-600">
                  {zhCN.workLocationSettingsPanel.cards.createdAt}:{" "}
                  {workLocation.createdAt ? new Date(workLocation.createdAt).toLocaleString("zh-CN") : "未记录时间"}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={locationPendingDeletion !== null}
        title={zhCN.workLocationSettingsPanel.deleteDialog.title}
        description={
          locationPendingDeletion
            ? `${zhCN.workLocationSettingsPanel.deleteConfirm}（${locationPendingDeletion.name}）`
            : zhCN.workLocationSettingsPanel.deleteConfirm
        }
        confirmLabel={zhCN.workLocationSettingsPanel.deleteDialog.confirm}
        cancelLabel={zhCN.workLocationSettingsPanel.deleteDialog.cancel}
        onCancel={() => setLocationPendingDeletion(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
