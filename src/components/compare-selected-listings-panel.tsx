"use client";

import { byokHeaders } from "@/lib/local-store/byok-credentials";
import { AiDecisionBridge } from "./ai-decision-bridge-modal";

import { KeyTag } from "@/components/ui/key-tag";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { prepareComparePickerListings } from "@/lib/portfolio/scale-helpers";
import { shareCopy } from "@/content/zh-cn";
import { useToast } from "./ui/toast";
import { buildComparisonShareText, renderComparisonShareImage, downloadShareBlob } from "@/lib/compare/share-export";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { CompareExplanationPanel } from "@/components/compare-explanation-panel";
import { comparisonResearch } from "./listing-research-panel";
import { CompareTable } from "@/components/compare-table";

import { buildCompareExplanationInput } from "@/lib/ai/compare-explanation-input";
import {
  type ComparisonInput,
} from "@/lib/algorithm/comparison";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getAllClientListings, getComparisonModels } from "@/lib/local-store/listing-lookup";
import {
  compareMockAiExplanationCopy,
  compareSelectedListingsCopy,
  rc2Copy, zhCN,
  uiCopy,
} from "@/content/zh-cn";
import type { CompareExplanationOutput } from "@/types/ai-compare-explanation";
import type { Listing, ListingCommuteSource } from "@/types/listing";

type CompareSelectedListingsPanelProps = {
  selectedIds: string[];
};

type FoundListingsResult = {
  foundListings: Listing[];
  missingIds: string[];
};

type MockAiExplanationStatus = "idle" | "loading" | "success" | "error";

type MockAiExplanationApiResponse =
  | {
      ok: true;
      provider: "mock";
      data: CompareExplanationOutput;
    }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
      };
    };

const missingFieldLabels: Record<
  ComparisonInput["missingFields"][number],
  string
> = {
  rentMonthly: "月租",
  areaSqm: "面积",
  layout: "户型",
  district: "区域",
  areaLabel: "位置线索",
  commuteMinutes: "通勤时间",
  referenceScore: "参考评分",
  subjectiveSummary: "主观评分",
};

const riskFlagLabels: Record<ComparisonInput["riskFlags"][number], string> = {
  missingLocation: "缺少位置线索",
  missingCommute: "缺少通勤结果",
  missingSubjectiveRating: "缺少主观评分",
  highRent: rc2Copy.overBudget,
  lowArea: "面积偏小",
  longCommute: "通勤偏长",
  commercialUtilities: rc2Copy.commercial,
};

function findListingsByIds(
  listings: Listing[],
  selectedIds: string[],
): FoundListingsResult {
  const listingById = new Map(listings.map((listing) => [listing.id, listing]));
  const foundListings: Listing[] = [];
  const missingIds: string[] = [];

  for (const id of selectedIds) {
    const listing = listingById.get(id);

    if (listing) {
      foundListings.push(listing);
    } else {
      missingIds.push(id);
    }
  }

  return { foundListings, missingIds };
}

function formatNumber(value: number | undefined, suffix = "") {
  return typeof value === "number" ? `${value}${suffix}` : zhCN.common.pending;
}


function getCommuteSourceLabel(source: ListingCommuteSource | undefined) {
  return source ? zhCN.listingCard.commuteSource[source] : zhCN.common.pending;
}

function renderTagList(items: string[], emptyText: string) {
  if (items.length === 0) {
    return <span className="text-neutral-400">{emptyText}</span>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item}
          className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-xs text-neutral-600"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function renderMockAiList(title: string, items: string[]) {
  if (items.length === 0) {
    return null;
  }

  return (
    <article className="rounded-3xl border border-neutral-200 bg-white p-5">
      <h3 className="text-base font-semibold text-neutral-950">{title}</h3>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-neutral-600">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden="true" className="text-neutral-400">
              •
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function CompareSelectedListingsPanel({
  selectedIds,
}: CompareSelectedListingsPanelProps) {
  const toast = useToast();
  const [fallbackText, setFallbackText] = useState("");
  const [rendering, setRendering] = useState(false);
  const [listings, setListings] = useState<Listing[]>([]);
  const tags = useMemo(() => getListingTagMap(listings), [listings]);
  const [picked, setPicked] = useState(selectedIds);
  const [showRejected, setShowRejected] = useState(false);
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [mockAiStatus, setMockAiStatus] =
    useState<MockAiExplanationStatus>("idle");
  const [mockAiOutput, setMockAiOutput] =
    useState<CompareExplanationOutput | null>(null);
  const [mockAiError, setMockAiError] = useState<string | null>(null);
  const [mockAiConfirmationVisible, setMockAiConfirmationVisible] =
    useState(false);

  useEffect(() => {
    const hydration = window.setTimeout(() => {
      setListings(getAllClientListings());
      setLoaded(true);
    }, 0);
    const off = subscribeToListingChanges(() => setListings(getAllClientListings()));
    return () => { window.clearTimeout(hydration); off(); };
  }, []);

  const { foundListings, missingIds } = useMemo(
    () => findListingsByIds(listings, selectedIds),
    [listings, selectedIds],
  );

  const research = useMemo(() => comparisonResearch(listings, foundListings), [listings, foundListings]);
  const [comparisonModels, setComparisonModels] = useState<ComparisonInput[]>([]);
  useEffect(() => {
    let active = true;
    void getComparisonModels(foundListings).then((models) => {
      if (active) setComparisonModels(models);
    });
    return () => { active = false; };
  }, [foundListings]);

  async function handleGenerateMockAiExplanation() {
    setMockAiConfirmationVisible(false);
    setMockAiStatus("loading");
    setMockAiOutput(null);
    setMockAiError(null);

    try {
      const response = await fetch("/api/ai/compare-explanation", {
        method: "POST",
        mode: "same-origin", redirect: "error", headers: byokHeaders("text"),
        body: JSON.stringify(buildCompareExplanationInput(comparisonModels)),
      });

      if (response.status === 429) {
        setMockAiError(zhCN.rateLimited);
        setMockAiStatus("error");
        return;
      }

      const result = (await response.json()) as MockAiExplanationApiResponse;

      if (!response.ok || !result.ok) {
        throw new Error("mock_ai_explanation_failed");
      }

      setMockAiOutput(result.data);
      setMockAiStatus("success");
    } catch {
      setMockAiError(compareMockAiExplanationCopy.errorMessage);
      setMockAiStatus("error");
    }
  }

  function handleClearMockAiOutput() {
    setMockAiOutput(null);
    setMockAiError(null);
    setMockAiStatus("idle");
    setMockAiConfirmationVisible(false);
  }

  if (!loaded) {
    return (
      <section className="rounded-[2rem] border border-neutral-200 bg-white p-8 shadow-sm">
        <p className="text-sm text-neutral-500">
          {compareSelectedListingsCopy.loading}
        </p>
      </section>
    );
  }

  const copy = compareSelectedListingsCopy;
  const rejectedCount = listings.filter(listing => listing.status === "rejected").length;
  const choices = prepareComparePickerListings(listings, tags, { showRejected, query: listings.length >= 10 ? query : "" });
  const selected = listings.filter(listing => picked.includes(listing.id));
  const hiddenPicks = selected.filter(listing => !choices.includes(listing));
  const unpick = (id: string) => setPicked(current => current.filter(item => item !== id));
  const picker = listings.length ? (
    <form action="/compare" method="get" className="hf-panel hf-compare-picker">
      <fieldset><legend className="font-semibold">{rc2Copy.select}</legend>
        <div className="hf-picker-tools">
          {listings.length >= 10 && <input type="search" className="hf-field" placeholder={copy.search}
            aria-label={copy.search} value={query} onChange={event => setQuery(event.target.value)} />}
          {rejectedCount > 0 && <label><input type="checkbox" checked={showRejected}
            onChange={event => setShowRejected(event.target.checked)} />{copy.showRejected(rejectedCount)}</label>}
        </div>
        <div className="hf-picker-choices">
          {choices.map(listing => <label key={listing.id}>
            <input type="checkbox" name="ids" value={listing.id} checked={picked.includes(listing.id)}
              disabled={!picked.includes(listing.id) && selected.length >= 4}
              onChange={event => event.target.checked ? setPicked(current => [...current, listing.id]) : unpick(listing.id)} />
            <strong>#{tags.get(listing.id)!.label}</strong><span>{listing.title}</span>
            {listing.status === "shortlisted" && <small>{copy.priority}</small>}
          </label>)}
          {!choices.length && <p className="hf-muted text-sm">{copy.noMatches}</p>}
        </div>
      </fieldset>
      <div className="hf-picker-submit">
        <button type="submit" className="hf-button hf-button-primary" disabled={selected.length < 2 || selected.length > 4}>
          {comparisonModels.length >= 2 ? rc2Copy.change : rc2Copy.start}
        </button>
        <span role="status">{copy.pickedCount(selected.length)}</span>
        {hiddenPicks.map(listing => {
          const tag = tags.get(listing.id)!.label;
          return <span key={listing.id}>
            <input type="hidden" name="ids" value={listing.id} />
            <button type="button" aria-label={copy.removeHidden(tag)} title={listing.title} onClick={() => unpick(listing.id)}>#{tag} ×</button>
          </span>;
        })}
      </div>
    </form>
  ) : <Link className="hf-button" href="/portfolio/new">{uiCopy.emptyTitle}</Link>;
  const ask = listings.length > 0 && <AiDecisionBridge mode="compare" initialIds={picked} />;
  if (comparisonModels.length < 2 || selectedIds.length > 4) return <>{picker}<div className="mt-4">{ask}</div></>;

  return (
    <section className="min-w-0">
      <details className="hf-scale-fold hf-picker-fold">
        <summary>{copy.pickerSummary(comparisonModels.length)}
          <span className="hf-fold-closed">{copy.changeSelection}</span>
          <span className="hf-fold-open">{copy.collapsePicker}</span>
        </summary>
        {picker}
      </details>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="hf-muted text-sm" role="status">
          {compareSelectedListingsCopy.foundPrefix}
          {comparisonModels.length}
          {compareSelectedListingsCopy.foundSuffix}
          {missingIds.length > 0 ? (
            <>
              {compareSelectedListingsCopy.missingPrefix}
              {missingIds.length}
              {compareSelectedListingsCopy.missingSuffix}
            </>
          ) : null}
        </p>
        <Link href="/portfolio" className="hf-button">
          {compareSelectedListingsCopy.returnToPortfolio}
        </Link>
      </div>

      <div className="my-4 flex flex-wrap gap-2">
        {ask}
        <button type="button" className="hf-button min-h-11" disabled={rendering} onClick={async () => {
          setRendering(true);
          try { downloadShareBlob(await renderComparisonShareImage(comparisonModels, tags), "housefolio-compare.png"); }
          catch { toast(shareCopy.imageFailed); } finally { setRendering(false); }
        }}>{shareCopy.png}</button>
        <button type="button" className="hf-button min-h-11" onClick={async () => {
          const text = buildComparisonShareText(comparisonModels, tags);
          try { await navigator.clipboard.writeText(text); setFallbackText(""); toast(shareCopy.copied); }
          catch { setFallbackText(text); toast(shareCopy.copyFailed); }
        }}>{shareCopy.text}</button>
      </div>
      {fallbackText && <label>{shareCopy.copyFailed}<textarea readOnly className="hf-field" rows={6}
        value={fallbackText} onFocus={e => e.target.select()} /></label>}
      <CompareTable key={JSON.stringify(comparisonModels.map(m => m.listingId))} models={comparisonModels} tags={tags} research={research} />
      <CompareExplanationPanel models={comparisonModels} />

      <section className="hf-panel mt-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-neutral-500">
              {compareMockAiExplanationCopy.badge}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-neutral-950">
              {compareMockAiExplanationCopy.title}
            </h2>
            <p className="mt-3 text-base leading-7 text-neutral-600">
              {compareMockAiExplanationCopy.description}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setMockAiError(null);
              setMockAiConfirmationVisible(true);
            }}
            disabled={mockAiStatus === "loading"}
            className="inline-flex min-h-11 items-center rounded-full bg-neutral-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
          >
            {mockAiStatus === "loading"
              ? compareMockAiExplanationCopy.loadingAction
              : compareMockAiExplanationCopy.action}
          </button>
        </div>

        <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-sm leading-6 text-neutral-500">
          {compareMockAiExplanationCopy.boundaryNote}
        </p>

        {mockAiConfirmationVisible ? (
          <div className="mt-4 rounded-3xl border border-neutral-200 bg-white p-5">
            <div className="max-w-3xl">
              <h3 className="text-base font-semibold text-neutral-950">
                {compareMockAiExplanationCopy.confirmation.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-neutral-600">
                {compareMockAiExplanationCopy.confirmation.body}
              </p>
              <p className="mt-2 text-sm">
                {rc2Copy.mapping} · {comparisonModels.map((m,i) => m.title + " → " + rc2Copy.alias(i)).join(" / ")}
              </p>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <article className="rounded-2xl bg-neutral-50 p-4">
                <h4 className="text-sm font-semibold text-neutral-900">
                  {compareMockAiExplanationCopy.confirmation.sentDataTitle}
                </h4>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-neutral-600">
                  {compareMockAiExplanationCopy.confirmation.sentDataItems.map(
                    (item) => (
                      <li key={item} className="flex gap-2">
                        <span aria-hidden="true" className="text-neutral-400">
                          •
                        </span>
                        <span>{item}</span>
                      </li>
                    ),
                  )}
                </ul>
              </article>

              <article className="rounded-2xl bg-neutral-50 p-4">
                <h4 className="text-sm font-semibold text-neutral-900">
                  {compareMockAiExplanationCopy.confirmation.notSentDataTitle}
                </h4>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-neutral-600">
                  {compareMockAiExplanationCopy.confirmation.notSentDataItems.map(
                    (item) => (
                      <li key={item} className="flex gap-2">
                        <span aria-hidden="true" className="text-neutral-400">
                          •
                        </span>
                        <span>{item}</span>
                      </li>
                    ),
                  )}
                </ul>
              </article>
            </div>

            <p className="mt-4 rounded-2xl bg-neutral-50 px-4 py-3 text-sm leading-6 text-neutral-500">
              {compareMockAiExplanationCopy.confirmation.disclaimer}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleGenerateMockAiExplanation}
                disabled={mockAiStatus === "loading"}
                className="inline-flex min-h-11 items-center rounded-full bg-neutral-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
              >
                {mockAiStatus === "loading"
                  ? compareMockAiExplanationCopy.loadingAction
                  : compareMockAiExplanationCopy.confirmation.confirmAction}
              </button>

              <button
                type="button"
                onClick={() => setMockAiConfirmationVisible(false)}
                disabled={mockAiStatus === "loading"}
                className="inline-flex min-h-11 items-center rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-medium text-neutral-700 transition hover:border-neutral-500 disabled:cursor-not-allowed disabled:text-neutral-400"
              >
                {compareMockAiExplanationCopy.confirmation.cancelAction}
              </button>
            </div>
          </div>
        ) : null}

        {mockAiError ? (
          <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
            {mockAiError}
          </p>
        ) : null}

        {mockAiOutput ? (
          <div className="mt-5">
            <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-6 text-neutral-500">
                {compareMockAiExplanationCopy.sessionOnlyNote}
              </p>
              <button
                type="button"
                onClick={handleClearMockAiOutput}
                className="inline-flex min-h-11 items-center rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:border-neutral-500"
              >
                {compareMockAiExplanationCopy.clearOutputAction}
              </button>
            </div>

            <article className="rounded-3xl border border-neutral-200 bg-white p-5">
              <h3 className="text-base font-semibold text-neutral-950">
                {compareMockAiExplanationCopy.sections.summary}
              </h3>
              <p className="mt-3 text-sm leading-6 text-neutral-600">
                {mockAiOutput.summary}
              </p>
            </article>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {renderMockAiList(
                compareMockAiExplanationCopy.sections.tradeoffs,
                mockAiOutput.tradeoffs,
              )}
              {renderMockAiList(
                compareMockAiExplanationCopy.sections.commuteNotes,
                mockAiOutput.commuteNotes,
              )}
              {renderMockAiList(
                compareMockAiExplanationCopy.sections.riskExplanations,
                mockAiOutput.riskExplanations,
              )}
              {renderMockAiList(
                compareMockAiExplanationCopy.sections.missingFieldNotes,
                mockAiOutput.missingFieldNotes,
              )}
              {renderMockAiList(
                compareMockAiExplanationCopy.sections.checklist,
                mockAiOutput.checklist,
              )}
            </div>

            <p className="mt-5 rounded-2xl bg-white px-4 py-3 text-sm leading-6 text-neutral-500">
              {mockAiOutput.disclaimer}
            </p>
          </div>
        ) : null}
      </section>

      <details className="hf-panel mt-6">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          {uiCopy.compareSummaries}
        </summary>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {comparisonModels.map((model) => (
            <article
              key={model.listingId}
              className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-neutral-500">
                    {model.district} / {model.localAddressHint ?? model.areaLabel ?? zhCN.common.pending}
                  </p>
                  <h3 className="mt-2 text-xl font-semibold tracking-tight text-neutral-950">
                    {tags.has(model.listingId) && <KeyTag small tag={tags.get(model.listingId)!} />} {model.title}
                  </h3>
                </div>

                <span className="rounded-full bg-white px-3 py-1 text-xs text-neutral-500">
                  {zhCN.common.listingStatus[model.status]}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3">
                <div className="rounded-2xl bg-white p-4">
                  <p className="text-xs text-neutral-500">
                    {compareSelectedListingsCopy.fields.rent}
                  </p>
                  <p className="mt-2 text-xl font-semibold text-neutral-950">
                    {model.rentMonthly === undefined ? "待补充" : zhCN.common.currencyCny + model.rentMonthly}
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-4">
                  <p className="text-xs text-neutral-500">
                    {compareSelectedListingsCopy.fields.commute}
                  </p>
                  <p className="mt-2 text-xl font-semibold text-neutral-950">
                    {formatNumber(model.commuteMinutes, zhCN.common.minute)}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {getCommuteSourceLabel(model.commuteSource)}
                  </p>
                  <p className="mt-1 text-xs text-emerald-800">
                    {research.get(model.listingId)?.progress}
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-4">
                  <p className="text-xs text-neutral-500">
                    {shareCopy.real}
                  </p>
                  <p className="mt-2 text-xl font-semibold text-neutral-950">
                    {model.effectiveMonthlyCost === undefined ? zhCN.common.pending : "¥" + model.effectiveMonthlyCost.toLocaleString("zh-CN")}
                  </p>
                  <small>{shareCopy.upfront} · {model.initialCashflow === undefined ? zhCN.common.pending : "¥" + model.initialCashflow.toLocaleString("zh-CN")}</small>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-2">
                <div className="rounded-2xl bg-white p-4">
                  <p className="text-xs text-neutral-500">
                    {compareSelectedListingsCopy.fields.area}
                  </p>
                  <p className="mt-2 text-sm font-medium text-neutral-800">
                    {formatNumber(model.areaSqm, zhCN.common.sqm)}
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-4">
                  <p className="text-xs text-neutral-500">
                    {compareSelectedListingsCopy.fields.layout}
                  </p>
                  <p className="mt-2 text-sm font-medium text-neutral-800">
                    {model.layout}
                  </p>
                </div>

              </div>

              <div className="mt-4 rounded-2xl bg-white p-4">
                <p className="text-xs text-neutral-500">
                  {compareSelectedListingsCopy.fields.missingFields}
                </p>
                <div className="mt-2">
                  {renderTagList(
                    model.missingFields.filter(f => f !== "referenceScore").map(
                      (field) => missingFieldLabels[field],
                    ),
                    compareSelectedListingsCopy.empty.noMissingFields,
                  )}
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-white p-4">
                <p className="text-xs text-neutral-500">
                  {compareSelectedListingsCopy.fields.riskFlags}
                </p>
                <div className="mt-2">
                  {renderTagList(
                    model.riskFlags.map((flag) => riskFlagLabels[flag]),
                    compareSelectedListingsCopy.empty.noRiskFlags,
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </details>

      <p className="mt-6 rounded-2xl bg-neutral-100 px-4 py-3 text-sm leading-6 text-neutral-600">
        {compareSelectedListingsCopy.referenceNote}
      </p>
    </section>
  );
}
