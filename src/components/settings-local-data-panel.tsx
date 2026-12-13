"use client";
import { settingsHubCopy as copy } from "@/content/zh-cn";
import { getAllPhotos } from "@/lib/storage/photos";
import { loadLocalListings } from "@/lib/local-store/listings";
import { computeRestoreDiff, type RestoreDiffSummary } from "@/lib/privacy/restore-diff";
import { CityPolicyReferenceCard } from "./settings-packs-panel";
import { chinaSafetyCopy } from "@/content/zh-cn";
import { applyFullHouseFolioArchive, downloadFullHouseFolioArchive, parseFullHouseFolioArchive } from "@/lib/privacy/full-archive";
import { isZipBytes } from "@/lib/privacy/zip-archive";
import { archiveCopy, localViewingCopy } from "@/content/zh-cn";

import { type ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { DecisionPreferencesEditor } from "./decision-preferences-editor";
import { getTagSummary } from "@/lib/local-store/listing-tags";
import { decisionLabels, inspectionCopy, settingsTagCopy } from "@/content/zh-cn";
import { CITY_CONFIGS, DEFAULT_CITY_CODE } from "@/lib/lbs/city-config";
import { getSelectedCityCode, saveUserPreferences } from "@/lib/local-store/user-preferences";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { zhCN, uiCopy } from "@/content/zh-cn";
import {
  clearLocalHouseFolioData,
  downloadLocalHouseFolioData,
  getLocalHouseFolioDataSnapshot,
  type LocalHouseFolioDataExport,
} from "@/lib/privacy/local-data";
import {
  applyHouseFolioLocalDataImportPayload,
  parseHouseFolioLocalDataImportJson,
} from "@/lib/privacy/local-data-import";

const localDataLabels: Record<string, string> = {
  ...zhCN.settingsLocalDataPanel.localDataLabels,
};

type MessageTone = "success" | "error";

export async function previewRestore(incomingPayload: Record<string, unknown>, incomingPhotoCount: number, isFullArchive: boolean) {
  const currentPhotoCount = (await getAllPhotos()).length;
  return computeRestoreDiff({
    currentListingIds: loadLocalListings().map(l => l.id), currentPhotoCount, incomingPayload, incomingPhotoCount, isFullArchive,
  });
}

export function RestoreSummary({ diff }: { diff: RestoreDiffSummary }) {
  const replacesListings = diff.isFullArchive || diff.hasListingsInPayload;
  return <div className="hf-restore-diff">
    <span>{copy.current(diff.currentListingCount, diff.currentPhotoCount)}</span>
    <span>{copy.incoming(diff.incomingListingCount, diff.incomingPhotoCount)}</span>
    <strong>{replacesListings ? copy.change(diff.localOnlyCount, diff.overlapCount, diff.incomingOnlyCount) : copy.noListings}</strong>
    <span>{copy.coverage(diff.coveredGroupCount, diff.omittedGroupCount)}</span>
    <span>{diff.isFullArchive ? copy.full : copy.partial}</span>
  </div>;
}

type PendingImportConfirmation = {
  diff: RestoreDiffSummary;
  archive?: Awaited<ReturnType<typeof parseFullHouseFolioArchive>>;
  payload: Parameters<typeof applyHouseFolioLocalDataImportPayload>[0];
  importableCount: number;
  ignoredCount: number;
};

export function SettingsLocalDataPanel({ section = "all" }: { section?: "criteria" | "backup" | "danger" | "all" } = {}) {
  const [snapshot, setSnapshot] = useState<LocalHouseFolioDataExport | null>(
    null,
  );
  const [tagSummary, setTagSummary] = useState<ReturnType<typeof getTagSummary> | null>(null);
  const [city, setCity] = useState(DEFAULT_CITY_CODE);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<MessageTone>("success");
  const [selectedImportFile, setSelectedImportFile] = useState<File | null>(
    null,
  );
  const [isImporting, setIsImporting] = useState(false);
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [pendingImportConfirmation, setPendingImportConfirmation] =
    useState<PendingImportConfirmation | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshSnapshot = useCallback(() => {
    if (section === "criteria" || section === "all") setCity(getSelectedCityCode());
    if (section === "backup" || section === "all") {
      setSnapshot(getLocalHouseFolioDataSnapshot());
      setTagSummary(getTagSummary());
    }
  }, [section]);

  function showSuccess(nextMessage: string) {
    setMessageTone("success");
    setMessage(nextMessage);
  }

  function showError(nextMessage: string) {
    setMessageTone("error");
    setMessage(nextMessage);
  }

  useEffect(() => {
    const hydration = window.setTimeout(refreshSnapshot, 0);
    const unsubscribe = subscribeToListingChanges(refreshSnapshot);
    return () => {
      window.clearTimeout(hydration);
      unsubscribe();
    };
  }, [refreshSnapshot]);

  function handleExport() {
    downloadLocalHouseFolioData();
    showSuccess(zhCN.settingsLocalDataPanel.messages.exportStarted);
  }

  function confirmClear() {
    clearLocalHouseFolioData();

    setIsClearDialogOpen(false);
    showSuccess(zhCN.settingsLocalDataPanel.messages.cleared);
  }

  function handleImportFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedImportFile(file);
    setMessage("");
  }

  async function handleImport() {
    if (!selectedImportFile) {
      showError(zhCN.settingsLocalDataPanel.importJson.errors.noFileSelected);
      return;
    }

    setIsImporting(true);

    try {
      const bytes = new Uint8Array(await selectedImportFile.arrayBuffer());
      if (isZipBytes(bytes)) {
        const archive = await parseFullHouseFolioArchive(bytes);
        const diff = await previewRestore(archive.payload, archive.photoCount, true);
        setPendingImportConfirmation({diff, archive, payload: archive.payload, importableCount: archive.importableKeys.length, ignoredCount: archive.ignoredKeys.length});
        return;
      }
      const parseResult = parseHouseFolioLocalDataImportJson(new TextDecoder().decode(bytes));

      if (!parseResult.ok) {
        showError(parseResult.message);
        return;
      }

      setPendingImportConfirmation({
        diff: await previewRestore(parseResult.payload, 0, false),
        payload: parseResult.payload,
        importableCount: parseResult.importableKeys.length,
        ignoredCount: parseResult.ignoredKeys.length,
      });
    } catch {
      showError(zhCN.settingsLocalDataPanel.importJson.errors.importFailed);
    } finally {
      setIsImporting(false);
    }
  }

  async function confirmImport() {
    if (!pendingImportConfirmation || isImporting) {
      return;
    }

    try {
      setIsImporting(true);
      const applyResult = pendingImportConfirmation.archive ? await applyFullHouseFolioArchive(pendingImportConfirmation.archive) : applyHouseFolioLocalDataImportPayload(
        pendingImportConfirmation.payload,
      );

      setSelectedImportFile(null);

      if (importFileInputRef.current) {
        importFileInputRef.current.value = "";
      }

      showSuccess(
        `${zhCN.settingsLocalDataPanel.importJson.messages.success} ${zhCN.settingsLocalDataPanel.importJson.importedKeys}: ${applyResult.importedKeys.length}`,
      );
    } catch {
      showError(zhCN.settingsLocalDataPanel.importJson.errors.importFailed);
    } finally {
      setIsImporting(false);
      setPendingImportConfirmation(null);
    }
  }

  const messageClassName =
    messageTone === "error"
      ? "rounded-2xl bg-[#fae8df] px-5 py-4 text-sm text-[#873c20]"
      : "rounded-2xl bg-[#ebefdc] px-5 py-4 text-sm text-[#394729]";

  return (
    <div className="space-y-6">
      {message ? (
        <div
          className={messageClassName}
          role={messageTone === "error" ? "alert" : "status"}
        >
          {message}
        </div>
      ) : null}

      {(section === "criteria" || section === "all") && <>
      <details id="search" open className="hf-panel scroll-mt-20"><summary className="min-h-11 cursor-pointer py-2">{decisionLabels.title}</summary><DecisionPreferencesEditor /></details>
      <section id="city" className="hf-panel">
        <label htmlFor="search-city" className="block text-xl font-semibold">{zhCN.cityPreferences.label}</label>
        <div className="mt-3 flex items-center gap-3">
          <select id="search-city" className="hf-field" value={city}
            onChange={event => saveUserPreferences({ selectedCityCode: event.target.value })}>
            {CITY_CONFIGS.map(option => <option key={option.code} value={option.code}>{option.name}</option>)}
          </select>
          <button type="button" className="hf-button shrink-0" onClick={() => saveUserPreferences({selectedCityCode: undefined})}>
            {zhCN.cityPreferences.reset}
          </button>
        </div>
        <CityPolicyReferenceCard cityCode={city} />
      </section>

      </>}
      {(section === "backup" || section === "all") && <>
      <section id="backup" className="hf-panel scroll-mt-20">
        <h2 className="text-2xl font-semibold">
          {archiveCopy.title}
        </h2>

        <p className="mt-3 text-sm leading-6 hf-muted">
          {zhCN.settingsLocalDataPanel.controls.description}
        </p>

        <p className="hf-muted mt-4 text-sm leading-6">{archiveCopy.hint}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="hf-button hf-button-primary min-h-11" onClick={async () => {
            try { await downloadFullHouseFolioArchive(); showSuccess(zhCN.settingsLocalDataPanel.messages.exportStarted); }
            catch { showError(archiveCopy.exportFailed); }
          }}>{archiveCopy.full}</button>
          <button
            type="button"
            onClick={handleExport}
            className="hf-button"
          >
            {archiveCopy.json}
          </button>

          <button
            type="button"
            onClick={refreshSnapshot}
            className="hf-button"
          >
            {zhCN.settingsLocalDataPanel.controls.refreshSnapshot}
          </button>
        </div>
      </section>

      <section className="hf-panel">
        <h2 className="text-2xl font-semibold">
          {archiveCopy.importTitle}
        </h2>

        <p className="mt-3 text-sm leading-6 hf-muted">
          {archiveCopy.hint}
        </p>

        <p className="mt-3 rounded-2xl bg-[#fbedd6] px-4 py-3 text-sm leading-6 text-[#754415]">
          {archiveCopy.replace}
        </p>

        <div className="mt-5 space-y-3">
          <label htmlFor="backup-file" className="flex min-h-11 items-center cursor-pointer text-sm font-medium">
            {archiveCopy.choose}
          </label>

          <input
            id="backup-file" ref={importFileInputRef}
            type="file"
            aria-label={archiveCopy.importTitle}
            accept="application/json,.json,application/zip,.zip,.housefolio.zip"
            onChange={handleImportFileChange}
            className="hf-field block w-full cursor-pointer text-sm file:mr-3 file:rounded-full file:border-0 file:bg-[#ebeeda] file:px-4 file:py-2 file:text-sm"
          />

          <p className="text-sm hf-muted">
            {selectedImportFile
              ? `${zhCN.settingsLocalDataPanel.importJson.selectedFilePrefix}${selectedImportFile.name}`
              : zhCN.settingsLocalDataPanel.importJson.noFileSelected}
          </p>

          <button
            type="button"
            onClick={handleImport}
            disabled={!selectedImportFile || isImporting}
            className="hf-button disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isImporting
              ? zhCN.settingsLocalDataPanel.importJson.importing
              : zhCN.settingsLocalDataPanel.importJson.action}
          </button>
        </div>
      </section>

      <section className="hf-panel">
        <h2 className="text-xl font-semibold">{uiCopy.dataOverview}</h2>
        {snapshot ? (
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {tagSummary && <div className="border-b pb-3"><dt className="hf-muted text-sm">{settingsTagCopy.title}</dt><dd className="mt-2 font-semibold">{settingsTagCopy.summary(tagSummary.assigned, tagSummary.next)}</dd></div>}
            {snapshot.items.map((item) => (
              <div key={item.key} className="border-b border-[#e2dfd2] pb-3">
                <dt className="hf-muted text-sm">
                  {localDataLabels[item.key] ?? item.label}
                </dt>
                <dd className="mt-2 text-2xl font-semibold tabular-nums">
                  {item.count}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="hf-muted mt-4" role="status">
            {uiCopy.loading}
          </p>
        )}
        {snapshot && <>
          <FieldCounts rows={snapshot.items.find(item => item.key === "housefolio:listing-viewing-records")?.value}
            title={inspectionCopy.coverage} labels={{ inspectionChecks: inspectionCopy.title }} />
          <FieldCounts rows={snapshot.items.find(item => item.key === "housefolio:listing-viewing-records")?.value}
            title={chinaSafetyCopy.coverage} labels={{ formaldehydeChecks: chinaSafetyCopy.formal, sharedHousingChecks: chinaSafetyCopy.shared }} />
          <FieldCounts rows={snapshot.items.find(item => item.key === "housefolio:listing-viewing-records")?.value}
            title={localViewingCopy.contactCoverage} labels={localViewingCopy.labels} />
          <FieldCounts rows={snapshot.items.find(item => item.key === "housefolio:listings")?.value}
            title={zhCN.rentalTerms.fieldCoverage} labels={zhCN.rentalTerms.fields} />
          <FieldCounts rows={snapshot.items.find(item => item.key === "housefolio:commute-results")?.value}
            title={zhCN.cityPreferences.commuteCoverage} labels={zhCN.cityPreferences.commuteFields} />
        </>}
        <details className="mt-6">
          <summary className="hf-muted cursor-pointer py-2 text-sm">
            {uiCopy.technicalDetails}
          </summary>
          <ul className="mt-3 space-y-3">
            {snapshot?.items.map((item) => (
              <li key={item.key} className="break-all text-sm">
                <code>{item.key}</code>
                <span className="hf-muted ml-3">
                  {zhCN.settingsLocalDataPanel.snapshot.exists}：
                  {item.exists ? zhCN.common.yes : zhCN.common.no}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </section>

      </>}
      {(section === "danger" || section === "all") && <>
      <section id="danger" className="hf-panel scroll-mt-20 !border-[#d7b7ae]">
        <dl className="mb-6 grid gap-3 sm:grid-cols-2">
          {copy.boundaries.map(([name, detail]) => <div key={name} className="rounded-xl bg-[#f6f3eb] p-3">
            <dt className="font-semibold">{name}</dt><dd className="hf-muted mt-1 text-sm leading-6">{detail}</dd>
          </div>)}
        </dl>
        <h2 className="text-xl font-semibold text-[#8f3029]">
          {uiCopy.dangerTitle}
        </h2>
        <p className="hf-muted my-4 text-sm leading-6">{uiCopy.dangerBody}</p>
        <button
          type="button"
          onClick={() => setIsClearDialogOpen(true)}
          className="hf-button hf-button-danger"
        >
          {zhCN.settingsLocalDataPanel.controls.clearLocalData}
        </button>
      </section>
      <section className="hf-panel">
        <h2 className="text-2xl font-semibold">
          {zhCN.settingsLocalDataPanel.complianceBoundary.title}
        </h2>

        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 hf-muted">
          {zhCN.settingsLocalDataPanel.complianceBoundary.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      </>}

      <ConfirmDialog
        isOpen={isClearDialogOpen}
        title={zhCN.settingsLocalDataPanel.messages.clearDialogTitle}
        description={zhCN.settingsLocalDataPanel.messages.clearConfirm}
        confirmLabel={zhCN.settingsLocalDataPanel.messages.clearDialogConfirm}
        cancelLabel={zhCN.settingsLocalDataPanel.messages.clearDialogCancel}
        onCancel={() => setIsClearDialogOpen(false)}
        onConfirm={confirmClear}
      />

      <ConfirmDialog
        isPending={isImporting}
        isOpen={pendingImportConfirmation !== null}
        title={zhCN.settingsLocalDataPanel.importJson.confirmDialogTitle}
        description={
          <>
            {pendingImportConfirmation && <RestoreSummary diff={pendingImportConfirmation.diff} />}
            {pendingImportConfirmation ? (
              <span className="mt-3 block rounded-xl bg-[#f4f0e7] px-4 py-3 text-xs leading-6 text-[#5f5a50]">
                {`${zhCN.settingsLocalDataPanel.importJson.recognizedKeys}: ${pendingImportConfirmation.importableCount}`}
                <br />
                {archiveCopy.photoSize(pendingImportConfirmation.archive?.photoCount ?? 0, pendingImportConfirmation.archive?.photoTotalBytes ?? 0)}<br />
                {`${zhCN.settingsLocalDataPanel.importJson.ignoredKeys}: ${pendingImportConfirmation.ignoredCount}`}
              </span>
            ) : null}
          </>
        }
        confirmLabel={
          zhCN.settingsLocalDataPanel.importJson.confirmDialogAction
        }
        cancelLabel={zhCN.settingsLocalDataPanel.importJson.confirmDialogCancel}
        onCancel={() => setPendingImportConfirmation(null)}
        onConfirm={confirmImport}
      />
    </div>
  );
}

function FieldCounts({ rows, title, labels }: { rows: unknown; title: string; labels: Record<string, string> }) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return (
    <details className="mt-4">
      <summary className="hf-muted cursor-pointer py-2 text-sm">{title}</summary>
      <dl className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        {Object.entries(labels).map(([field, label]) => (
          <div key={field}>
            <dt>{label}</dt>
            <dd className="tabular-nums">{rows.filter(row => row?.[field] !== undefined).length} / {rows.length}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
