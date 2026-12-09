"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { archiveCopy, zhCN, uiCopy } from "@/content/zh-cn";
import {
  clearAllListingPhotos,
  getListingPhotoStorageSummary,
} from "@/lib/storage/photos";
import type { ListingPhotoStorageSummary } from "@/types/listing-photo";

function formatBytes(sizeBytes: number): string {
  if (sizeBytes >= 1024 * 1024) {
    return `${(sizeBytes / 1024 / 1024).toFixed(1)} MB`;
  }

  if (sizeBytes >= 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }

  return `${sizeBytes} B`;
}

export function SettingsPhotoDataPanel() {
  const [summary, setSummary] = useState<ListingPhotoStorageSummary | null>(
    null,
  );
  const [isLoaded, setIsLoaded] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function refreshPhotoSummary() {
    try {
      const nextSummary = await getListingPhotoStorageSummary();
      setSummary(nextSummary);
      setErrorMessage("");
    } catch {
      setErrorMessage(zhCN.settingsPhotoDataPanel.states.loadFailed);
      setSummary(null);
    } finally {
      setIsLoaded(true);
    }
  }

  useEffect(() => {
    const hydration = window.setTimeout(() => void refreshPhotoSummary(), 0);
    const off = subscribeToListingChanges(() => { void refreshPhotoSummary(); });
    return () => { window.clearTimeout(hydration); off(); };
  }, []);

  async function confirmClearAllPhotos() {
    setIsClearing(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      await clearAllListingPhotos();
      await refreshPhotoSummary();
      setStatusMessage(zhCN.settingsPhotoDataPanel.messages.cleared);
      setIsClearDialogOpen(false);
    } catch {
      setErrorMessage(zhCN.settingsPhotoDataPanel.states.clearFailed);
    } finally {
      setIsClearing(false);
    }
  }

  return (
    <section id="photos" className="hf-panel scroll-mt-20">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            {zhCN.settingsPhotoDataPanel.eyebrow}
          </p>
          <h2 className="mt-1 text-2xl font-semibold text-white">
            {zhCN.settingsPhotoDataPanel.title}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
            {zhCN.settingsPhotoDataPanel.description}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              void refreshPhotoSummary();
            }}
            className="rounded-full border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            {zhCN.settingsPhotoDataPanel.actions.refresh}
          </button>
        </div>
      </div>

      {statusMessage ? (
        <div
          className="mt-5 rounded-xl border border-emerald-900 bg-emerald-950 px-4 py-3 text-sm text-emerald-200"
          role="status"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          className="mt-5 rounded-xl border border-amber-900 bg-amber-950 px-4 py-3 text-sm text-amber-200"
          role="alert"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-500">
            {zhCN.settingsPhotoDataPanel.metrics.photoCount}
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {isLoaded && summary ? summary.photoCount : uiCopy.loading}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-500">
            {zhCN.settingsPhotoDataPanel.metrics.totalSize}
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">
            {isLoaded && summary
              ? formatBytes(summary.totalSizeBytes)
              : uiCopy.loading}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-500">
            {zhCN.settingsPhotoDataPanel.metrics.storageLocation}
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-200">
            {zhCN.settingsPhotoDataPanel.values.localIndexedDb}
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-amber-800/80 bg-amber-950/40 p-4">
        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-amber-100">
          <li>{zhCN.settingsPhotoDataPanel.notices.localOnly}</li>
          <li>{zhCN.settingsPhotoDataPanel.notices.noCloudSync}</li>
          <li>{zhCN.settingsPhotoDataPanel.notices.noAi}</li>
          <li>{zhCN.settingsPhotoDataPanel.notices.browserDataWarning}</li>
          <li><a className="inline-flex min-h-11 items-center underline" href="#backup">{archiveCopy.zipLink}</a></li>
          <li>{zhCN.settingsPhotoDataPanel.notices.clearScope}</li>
        </ul>
      </div>

      <div className="mt-6 border-t border-[#d7b7ae] pt-5">
        <p className="hf-muted mb-3 text-sm">{uiCopy.dangerBody}</p>
        <button
          type="button"
          onClick={() => setIsClearDialogOpen(true)}
          disabled={isClearing}
          className="rounded-full border border-red-900 px-5 py-3 text-sm font-medium text-red-200 hover:bg-red-950 disabled:cursor-not-allowed disabled:text-red-900"
        >
          {isClearing
            ? zhCN.settingsPhotoDataPanel.actions.clearing
            : zhCN.settingsPhotoDataPanel.actions.clearAll}
        </button>
      </div>
      <ConfirmDialog
        isOpen={isClearDialogOpen}
        isPending={isClearing}
        title={zhCN.settingsPhotoDataPanel.messages.clearDialogTitle}
        description={zhCN.settingsPhotoDataPanel.messages.clearConfirm}
        confirmLabel={zhCN.settingsPhotoDataPanel.messages.clearDialogConfirm}
        cancelLabel={zhCN.settingsPhotoDataPanel.messages.clearDialogCancel}
        pendingLabel={zhCN.settingsPhotoDataPanel.actions.clearing}
        onCancel={() => setIsClearDialogOpen(false)}
        onConfirm={() => {
          void confirmClearAllPhotos();
        }}
      />
    </section>
  );
}
