"use client";
import { CityPolicyReferenceCard } from "./settings-packs-panel";
import { chinaSafetyCopy } from "@/content/zh-cn";
import { applyFullHouseFolioArchive, downloadFullHouseFolioArchive, parseFullHouseFolioArchive } from "@/lib/privacy/full-archive";
import { isZipBytes } from "@/lib/privacy/zip-archive";
import { archiveCopy, localViewingCopy } from "@/content/zh-cn";

import { type ChangeEvent, useEffect, useRef, useState } from "react";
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

type PendingImportConfirmation = {
  archive?: Awaited<ReturnType<typeof parseFullHouseFolioArchive>>;
  payload: Parameters<typeof applyHouseFolioLocalDataImportPayload>[0];
  importableCount: number;
  ignoredCount: number;
};

export function SettingsLocalDataPanel() {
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

  function refreshSnapshot() {
    setSnapshot(getLocalHouseFolioDataSnapshot());
    setCity(getSelectedCityCode());
    setTagSummary(getTagSummary());
  }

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
  }, []);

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
        setPendingImportConfirmation({archive, payload: archive.payload, importableCount: archive.importableKeys.length, ignoredCount: archive.ignoredKeys.length});
        return;
      }
      const parseResult = parseHouseFolioLocalDataImportJson(new TextDecoder().decode(bytes));

      if (!parseResult.ok) {
        showError(parseResult.message);
        return;
      }

      setPendingImportConfirmation({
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
      ? "rounded-2xl border border-red-900 bg-red-950 px-5 py-4 text-sm text-red-200"
      : "rounded-2xl border border-emerald-900 bg-emerald-950 px-5 py-4 text-sm text-emerald-200";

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

      <details id="search" open className="hf-panel scroll-mt-20"><summary className="min-h-11 cursor-pointer py-2">{decisionLabels.title}</summary><DecisionPreferencesEditor /></details>
      <section className="hf-panel">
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

      <section id="backup" className="hf-panel scroll-mt-20">
        <h2 className="text-2xl font-semibold text-white">
          {archiveCopy.title}
        </h2>

        <p className="mt-3 text-sm leading-6 text-slate-400">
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
            className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950 hover:bg-slate-200"
          >
            {archiveCopy.json}
          </button>

          <button
            type="button"
            onClick={refreshSnapshot}
            className="rounded-full border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            {zhCN.settingsLocalDataPanel.controls.refreshSnapshot}
          </button>
        </div>
      </section>

      <section className="hf-panel">
        <h2 className="text-2xl font-semibold text-white">
          {archiveCopy.importTitle}
        </h2>

        <p className="mt-3 text-sm leading-6 text-slate-400">
          {archiveCopy.hint}
        </p>

        <p className="mt-3 rounded-2xl border border-amber-900 bg-amber-950 px-4 py-3 text-sm leading-6 text-amber-100">
          {archiveCopy.replace}
        </p>

        <div className="mt-5 space-y-3">
          <label className="block text-sm font-medium text-slate-200">
            {archiveCopy.choose}
          </label>

          <input
            ref={importFileInputRef}
            type="file"
            aria-label={archiveCopy.importTitle}
            accept="application/json,.json,application/zip,.zip,.housefolio.zip"
            onChange={handleImportFileChange}
            className="block w-full cursor-pointer rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-300 file:mr-4 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium file:text-slate-950 hover:file:bg-slate-200"
          />

          <p className="text-sm text-slate-500">
            {selectedImportFile
              ? `${zhCN.settingsLocalDataPanel.importJson.selectedFilePrefix}${selectedImportFile.name}`
              : zhCN.settingsLocalDataPanel.importJson.noFileSelected}
          </p>

          <button
            type="button"
            onClick={handleImport}
            disabled={!selectedImportFile || isImporting}
            className="rounded-full border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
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

      <section className="hf-panel">
        <h2 className="text-2xl font-semibold text-white">
          {zhCN.settingsLocalDataPanel.complianceBoundary.title}
        </h2>

        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-400">
          {zhCN.settingsLocalDataPanel.complianceBoundary.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section id="danger" className="hf-panel scroll-mt-20 !border-[#d7b7ae]">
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
            <span className="block">
              {pendingImportConfirmation?.archive ? archiveCopy.replace : zhCN.settingsLocalDataPanel.importJson.confirmMessage}
            </span>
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
