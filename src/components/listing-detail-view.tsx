"use client";

import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { ListingDecisionSummary } from "./listing-decision-summary";
import { KeyTag } from "@/components/ui/key-tag";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import Link from "next/link";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { AddListingForm } from "./add-listing-form";
import { ListingContractChecklist } from "@/components/listing-contract-checklist";
import { ListingNotesPanel } from "@/components/listing-notes-panel";
import { ListingStatusPanel } from "@/components/listing-status-panel";
import { ListingCommutePanel } from "@/components/listing-commute-panel";
import { ListingPhotoPanel } from "@/components/listing-photo-panel";
import { ListingViewingRecordPanel } from "@/components/listing-viewing-record-panel";
import { detailDeleteCopy, getRentalTermTags, zhCN, uiCopy } from "@/content/zh-cn";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import type { ScoreBreakdown } from "@/lib/algorithm/score";
import {
  findClientListingById,
  findClientListingScoreById,
} from "@/lib/local-store/listing-lookup";
import { deleteListingCompletely } from "@/lib/local-store/listing-deletion";
import type { Listing } from "@/types/listing";

type ListingDetailViewProps = {
  listingId: string;
};

const statusText = zhCN.common.listingStatus;
const sourcePlatformText: Record<string, string> = {
  ...zhCN.common.sourcePlatform,
};

function formatCreatedDate(value: string): string {
  // Legacy entries already store a local calendar date.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? zhCN.common.pending : date.toLocaleDateString("zh-CN");
}

function RentalCostPanel({ listing }: { listing: Listing }) {
  const copy = zhCN.rentalTerms;
  const cost = calculateListingRealCost(listing);
  const terms = getRentalTermTags(listing, cost ? "conditions" : "all");
  const costFacts = cost?.costFlags.filter(flag =>
    flag === "high_upfront_cashflow" || flag === "sublease_verify_owner"
  ) ?? [];
  const monthlyRows = cost ? [
    [copy.costLabels.nominalRentMonthly, cost.nominalRentMonthly],
    [
      copy.costLabels.agencyFeeAmortizedMonthly,
      listing.agencyFeeMonths === undefined ? undefined : cost.agencyFeeAmortizedMonthly,
      listing.agencyFeeMonths === undefined ? undefined : copy.costLabels.agencyFeeOneTime + " ¥" + cost.agencyFeeOneTime.toLocaleString("zh-CN"),
    ],
    [copy.costLabels.serviceFeeMonthly, listing.serviceFeeMonthly],
    [copy.costLabels.propertyFeeMonthly, listing.propertyFeeMonthly],
    [
      copy.costLabels.heatingFeeMonthly,
      listing.heatingFeeAnnual === undefined ? undefined : cost.heatingFeeMonthly,
      listing.heatingFeeAnnual === undefined ? undefined : copy.fields.heatingFeeAnnual + " ¥" + listing.heatingFeeAnnual.toLocaleString("zh-CN"),
    ],
    [copy.costLabels.contractualMonthlyCost, cost.contractualMonthlyCost],
    [copy.costLabels.utilitySurchargeEstimateMonthly, cost.utilitySurchargeEstimateMonthly],
  ] as const : [];

  return (
    <section id="detail-cost" className="hf-panel hf-detail-section">
      <h2 className="text-xl font-semibold">{copy.panelTitle}</h2>
      {terms.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {terms.map((tag) => (
            <li key={tag} className="max-w-full break-words rounded-full bg-[#f0eee5] px-2.5 py-1 text-sm text-[#57594a]">
              {tag}
            </li>
          ))}
        </ul>
      )}
      {cost ? (
        <>
          <dl className="mt-4 grid gap-4 rounded-xl bg-[#eef1e4] p-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-[#50583e]">{copy.costLabels.effectiveMonthlyCost}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">¥{cost.effectiveMonthlyCost.toLocaleString("zh-CN")}</dd>
              {cost.hiddenMonthlyDelta > 0 && (
                <dd className="mt-1 text-sm text-[#50583e]">
                  {copy.costLabels.hiddenMonthlyDelta} ¥{cost.hiddenMonthlyDelta.toLocaleString("zh-CN")}
                </dd>
              )}
              {cost.rentPerSqmMonthly !== undefined && (
                <dd className="hf-muted mt-1 text-xs tabular-nums">
                  {copy.costLabels.rentPerSqmMonthly} {cost.rentPerSqmMonthly.toFixed(1)}
                </dd>
              )}
            </div>
            <div>
              <dt className="text-sm text-[#50583e]">{copy.costLabels.initialCashflow}</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {cost.initialCashflow !== undefined
                  ? <span className="text-2xl">¥{cost.initialCashflow.toLocaleString("zh-CN")}</span>
                  : <span className="hf-muted text-sm">{copy.amountUnknown}</span>}
              </dd>
              {cost.initialCashflow !== undefined && (
                <dd className="hf-muted mt-1 text-xs leading-5">{copy.upfrontNote}</dd>
              )}
            </div>
          </dl>
          <dl className="mt-4 divide-y divide-[#e2dfd2] text-sm">
            {monthlyRows.map(([label, value, basis]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="hf-muted">
                  {label}
                  {basis && <span className="ml-2 inline-block text-xs">{basis}</span>}
                </dt>
                <dd className="shrink-0 font-medium tabular-nums">
                  {value === undefined ? zhCN.common.pending : "¥" + value.toLocaleString("zh-CN")}
                </dd>
              </div>
            ))}
          </dl>
          <p className="hf-muted mt-3 text-xs leading-5">{copy.amortizationNote}</p>
          {cost.utilitySurchargeEstimateMonthly > 0 && (
            <p className="hf-muted mt-1 text-xs leading-5">{copy.estimateNote}</p>
          )}
          {costFacts.length > 0 && (
            <ul className="mt-4 space-y-1 border-l-2 border-[#a29c70] pl-3 text-sm text-[#625c3d]">
              {costFacts.map(flag => <li key={flag}>{copy.flagLabels[flag]}</li>)}
            </ul>
          )}
        </>
      ) : (
        <p className="hf-muted mt-3 text-sm">{copy.missingRent}</p>
      )}
    </section>
  );
}

function ScoreRow({
  label,
  score,
  weight,
}: {
  label: string;
  score: number;
  weight: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-200">{label}</p>
        <p className="text-base font-semibold text-white">{score.toFixed(1)}</p>
      </div>

      <div
        className="h-2.5 overflow-hidden rounded-full bg-slate-800"
        role="progressbar"
        aria-valuenow={Math.round(Math.max(0, Math.min(10, score)) * 10)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className="h-full rounded-full bg-[#727a3f]"
          style={{ width: `${Math.max(0, Math.min(100, score * 10))}%` }}
        />
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {zhCN.listingDetailView.l2.defaultWeight}: {weight}
      </p>
    </div>
  );
}

function ReferenceScorePanel({ score }: { score: ScoreBreakdown | undefined }) {
  if (!score) {
    return (
      <div className="mt-5 rounded-xl bg-slate-950 p-4">
        <p className="text-sm text-slate-500">
          {zhCN.listingDetailView.l2.referenceScore}
        </p>
        <p className="mt-2 text-lg text-white">{zhCN.common.pending}</p>
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-5">
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
        <p className="text-sm text-slate-400">
          {zhCN.listingDetailView.l2.referenceScore}
        </p>
        <p className="mt-2 text-4xl font-semibold tracking-tight text-white">
          {score.totalScore.toFixed(1)}
        </p>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          {score.explanation}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ScoreRow
          label={zhCN.listingDetailView.l2.rows.rent}
          score={score.rentScore}
          weight={score.lifeCircleActive ? "25%" : "29.4%"}
        />
        <ScoreRow
          label={zhCN.listingDetailView.l2.rows.area}
          score={score.areaScore}
          weight={score.lifeCircleActive ? "20%" : "23.5%"}
        />
        <ScoreRow
          label={zhCN.listingDetailView.l2.rows.commute}
          score={score.commuteScore}
          weight={score.lifeCircleActive ? "25%" : "29.4%"}
        />
        {score.lifeCircleActive && <ScoreRow
          label={zhCN.listingDetailView.l2.rows.lifeCircle}
          score={score.lifeCircleScore}
          weight={score.lifeCircleActive ? "15%" : "17.6%"}
        />}
        <ScoreRow
          label={zhCN.listingDetailView.l2.rows.subjective}
          score={score.subjectiveScore}
          weight={score.lifeCircleActive ? "15%" : "17.6%"}
        />
      </div>

      <div className="rounded-xl border border-amber-800/80 bg-amber-950/50 p-5">
        <p className="text-sm leading-6 text-amber-100">
          {zhCN.listingDetailView.l2.disclaimer}
        </p>
      </div>
    </div>
  );
}

export function ListingDetailView({ listingId }: ListingDetailViewProps) {
  const router = useRouter();
  const [listing, setListing] = useState<Listing | null>(null);
  const [scoreBreakdown, setScoreBreakdown] = useState<
    ScoreBreakdown | undefined
  >(undefined);
  const [editing, setEditing] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  function refreshListingState(id: string) {
    const found = findClientListingById(id);
    const score = findClientListingScoreById(id);

    setListing(found ?? null);
    setScoreBreakdown(score);
  }

  useEffect(() => {
    const hydration = window.setTimeout(() => {
      refreshListingState(listingId);
      setIsLoaded(true);
    }, 0);
    const off = subscribeToListingChanges(() => refreshListingState(listingId));
    return () => { window.clearTimeout(hydration); off(); };
  }, [listingId]);

  function closeDeleteDialog() {
    if (isDeleting) {
      return;
    }

    setDeleteDialogOpen(false);
  }

  async function confirmDeleteListing() {
    if (!listing || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setDeleteError("");

    try {
      await deleteListingCompletely(listing.id);
      const context = new URLSearchParams(window.location.search);
      const back = new URLSearchParams();
      if (context.get("view") === "list") back.set("view", "list");
      for (const id of context.getAll("pick")) {
        if (id !== listing.id) back.append("pick", id);
      }
      router.replace(back.size ? "/portfolio?" + back : "/portfolio");

    } catch {
      setDeleteError(zhCN.listingDetailView.dangerZone.error);
    } finally {
      setIsDeleting(false);
    }
  }

  if (!isLoaded) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-slate-300">
        {zhCN.listingDetailView.loading}
      </div>
    );
  }

  const detailTag = listing && getListingTagMap().get(listing.id);
  if (!listing) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-2xl font-semibold text-white">
          {zhCN.listingDetailView.notFound.title}
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          {zhCN.listingDetailView.notFound.description}
        </p>
        <Link
          href="/portfolio"
          className="mt-6 inline-flex rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950 hover:bg-slate-200"
        >
          {zhCN.listingDetailView.notFound.action}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section className="min-w-0 space-y-6">
        <nav
          aria-label={uiCopy.detailSections.overview}
          className="hf-section-links"
        >
          {Object.entries(uiCopy.detailSections).map(([id, label]) => (
            <a key={id} href={"#detail-" + id}>
              {label}
            </a>
          ))}
        </nav>
        <div id="detail-overview" className="hf-panel hf-detail-section">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 text-sm text-slate-500">
                {[listing.district, listing.addressHint].filter(Boolean).join(" / ") || "位置待补充"}
              </p>
              {detailTag && <KeyTag tag={detailTag} />}
              <h1 className="hf-title">{listing.title}</h1>
            </div>

            <span className="rounded-full bg-slate-800 px-3 py-1 text-sm text-slate-300">
              {statusText[listing.status]}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl bg-slate-950 p-4">
              <p className="text-sm text-slate-500">
                {zhCN.listingDetailView.summaryCards.monthlyRent}
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {listing.rent === undefined ? "待补充" : zhCN.common.currencyCny + listing.rent}
              </p>
            </div>

            <div className="rounded-xl bg-slate-950 p-4">
              <p className="text-sm text-slate-500">
                {zhCN.listingDetailView.summaryCards.area}
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {listing.area === undefined ? "待补充" : listing.area + zhCN.common.sqm}
              </p>
            </div>

            <div className="rounded-xl bg-slate-950 p-4">
              <p className="text-sm text-slate-500">
                {zhCN.listingDetailView.summaryCards.layout}
              </p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {listing.layout || "待补充"}
              </p>
            </div>
          </div>

          {listing.sourceUrl ? (
            <a
              href={listing.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex text-sm text-slate-300 underline decoration-slate-600 underline-offset-4 hover:text-white"
            >
              {zhCN.listingDetailView.summaryCards.originalLink}
            </a>
          ) : null}
        </div>

      <ListingDecisionSummary listing={listing} />
        <RentalCostPanel listing={listing} />
        <ListingContractChecklist listingId={listing.id} />

        <button
          className="hf-button"
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
        >
          {editing ? "收起编辑" : "编辑基础信息"}
        </button>
        {editing && (
          <AddListingForm
            initial={listing}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              refreshListingState(listing.id);
            }}
          />
        )}
        <ListingStatusPanel
          listingId={listing.id}
          status={listing.status}
          onStatusChange={(nextStatus) =>
            setListing({
              ...listing,
              status: nextStatus,
            })
          }
        />

        <div id="detail-notes" className="hf-detail-section">
          <ListingNotesPanel
            listingId={listing.id}
            onRatingsSaved={() => {
              refreshListingState(listing.id);
            }}
          />
        </div>

        <div id="detail-viewing" className="hf-detail-section">
          <ListingViewingRecordPanel listingId={listing.id} status={listing.status} />
        </div>

        <div id="detail-photos" className="hf-detail-section">
          <ListingPhotoPanel
            listingId={listing.id}
            listingTitle={listing.title}
          />
        </div>

        <div id="detail-commute" className="hf-detail-section">
          <ListingCommutePanel
            key={JSON.stringify([listing.id, listing.district, listing.addressHint, listing.locationRef])}
            listingId={listing.id}
            listingTitle={listing.title}
            addressHint={listing.addressHint}
            locationRef={listing.locationRef}
            district={listing.district}
            commuteMinutes={listing.commuteMinutes}
            commuteSource={listing.commuteSource}
          />
        </div>

        <div id="detail-score" className="hf-panel hf-detail-section">
          <h2 className="text-2xl font-semibold text-white">
            {zhCN.listingDetailView.l2.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {zhCN.listingDetailView.l2.description}
          </p>

          <ReferenceScorePanel score={scoreBreakdown} />
        </div>

        <div className="hf-panel">
          <h2 className="text-xl font-semibold">{uiCopy.compareNext}</h2>
          <p className="hf-muted mt-2 text-sm leading-7">
            {uiCopy.compareNextBody}
          </p>
          <Link href="/portfolio" className="hf-button mt-4">
            {uiCopy.compareNextAction}
          </Link>
        </div>

        <details className="hf-panel">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{detailDeleteCopy.more}</summary>
          <p className="hf-muted mb-3 text-sm">{zhCN.listingDetailView.dangerZone.description}</p>
          <button type="button" className="hf-button hf-button-danger" disabled={isDeleting}
            onClick={() => { setDeleteError(""); setDeleteDialogOpen(true); }}>
            {zhCN.listingDetailView.dangerZone.deleteButton}
          </button>
        </details>
      </section>

      <aside className="space-y-6 lg:sticky lg:top-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-xl font-semibold text-white">
            {zhCN.listingDetailView.basicInfo.title}
          </h2>

          <dl className="mt-5 space-y-4 text-sm">
            <div>
              <dt className="text-slate-500">
                {zhCN.listingDetailView.basicInfo.sourcePlatform}
              </dt>
              <dd className="mt-1 text-slate-200">
                {sourcePlatformText[listing.sourcePlatform] ??
                  listing.sourcePlatform}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">
                {zhCN.listingDetailView.basicInfo.createdAt}
              </dt>
              <dd className="mt-1 text-slate-200">{formatCreatedDate(listing.createdAt)}</dd>
            </div>

            <div>
              <dt className="text-slate-500">
                {zhCN.listingDetailView.basicInfo.currentStatus}
              </dt>
              <dd className="mt-1 text-slate-200">
                {statusText[listing.status]}
              </dd>
            </div>

            <div>
              <dt className="text-slate-500">
                {zhCN.listingDetailView.basicInfo.dataScope}
              </dt>
              <dd className="mt-1 text-slate-200">
                {zhCN.listingDetailView.basicInfo.dataScopeValue}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-xl font-semibold text-white">
            {zhCN.listingDetailView.complianceBoundary.title}
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            {zhCN.listingDetailView.complianceBoundary.body}
          </p>
        </div>
      </aside>

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        isPending={isDeleting}
        title={zhCN.listingDeleteDialog.title}
        description={<>
          <p>{zhCN.listingDeleteDialog.description}</p>
          {!isDeleting && <Link className="inline-flex min-h-11 items-center underline" href="/settings">{detailDeleteCopy.backup}</Link>}
          {deleteError && <p role="alert" className="hf-error">{deleteError}</p>}
        </>}
        confirmLabel={zhCN.listingDeleteDialog.confirm}
        pendingLabel={zhCN.listingDeleteDialog.deleting}
        cancelLabel={zhCN.listingDeleteDialog.cancel}
        onCancel={closeDeleteDialog}
        onConfirm={() => {
          void confirmDeleteListing();
        }}
      />
    </div>
  );
}
