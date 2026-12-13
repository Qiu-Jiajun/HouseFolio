"use client";
import { packCopy } from "@/content/zh-cn";
import { getCityPack } from "@/lib/packs/city-pack";
import { CityPolicyReferenceCard } from "./settings-packs-panel";

import { CashCushion, ConfirmationLetter } from "./humanitarian-aid-panels";
import { detailEssentialsCopy as essentials, discreetCopy, keytagCopy } from "@/content/zh-cn";
import { detectUnverifiedGaps } from "@/lib/evidence/unverified-gaps";
import { pickNextQuestion } from "@/lib/evidence/next-question";
import { QuestionStrip } from "./question-strip";
import { AiDecisionBridge } from "./ai-decision-bridge-modal";

import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getLeaseHandover } from "@/lib/local-store/lease-handovers";
import { computeLeaseEndDate } from "@/lib/handover/lease-calendar";
import { LeaseHandoverPanel } from "./lease-handover-panel";
import { ListingDecisionSummary } from "./listing-decision-summary";
import { BargainingSandbox } from "./bargaining-sandbox";
import { getUserPreferences } from "@/lib/local-store/user-preferences";
import { calculateChinaNetCost } from "@/lib/algorithm/china-finance";
import { chinaFinanceCopy as finance, handoverCopy, localViewingCopy } from "@/content/zh-cn";
import { getListingContractReview } from "@/lib/local-store/listing-contract-reviews";
import { getListingContractChecklist } from "@/lib/local-store/listing-contract-checklists";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import { getListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { getListingPhotos } from "@/lib/storage/photos";
import { KeyTag } from "@/components/ui/key-tag";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import Link from "next/link";

import { useEffect, useState } from "react";
import { buildPortfolioPickHref } from "@/lib/compare/compare-picks";
import { QuickTempListingModal } from "./quick-temp-listing-modal";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { AddListingForm } from "./add-listing-form";
import { ListingContractChecklist } from "@/components/listing-contract-checklist";
import { ListingNotesPanel } from "@/components/listing-notes-panel";
import { ListingStatusPanel } from "@/components/listing-status-panel";
import { PoiRadarPanel } from "./poi-radar-panel";
import { radarCopy } from "@/content/zh-cn";
import { ListingResearchPanel } from "./listing-research-panel";
import { getListingResearch } from "@/lib/local-store/listing-research";
import { ListingCommutePanel } from "@/components/listing-commute-panel";
import { ListingPhotoPanel } from "@/components/listing-photo-panel";
import { ListingViewingRecordPanel } from "@/components/listing-viewing-record-panel";
import { detailDeleteCopy, getRentalTermTags, zhCN, uiCopy } from "@/content/zh-cn";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import {
  findClientListingById,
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
  const preferences = getUserPreferences();
  const deep = calculateChinaNetCost(listing, preferences);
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
      {deep && <>
        <dl className="mt-4 grid gap-3 sm:grid-cols-3" data-china-cost>
          {[[finance.deep, deep.deepMonthlyCost], [finance.net, deep.netOutOfPocketMonthly], [finance.upfront, deep.fullInitialCashflow]].map(([label,value])=>
            <div key={label} className="rounded-xl border p-3"><dt className="text-sm">{label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{typeof value === "number" ? "¥"+value.toLocaleString("zh-CN") : copy.amountUnknown}</dd></div>)}
        </dl>
        <p className="mt-3 text-sm">{[finance.months(deep.leaseMonths), copy.fields.freeRentDays+" "+finance.days(deep.freeRentDays),
          copy.fields.miscUpfrontFees+" ¥"+deep.miscUpfrontFees, listing.heatingType && copy.options.heatingType[listing.heatingType],
          listing.registrationSupport && copy.options.registrationSupport[listing.registrationSupport]].filter(Boolean).join(" · ")}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          {[[finance.utility,deep.scaledUtilityMonthly],[finance.heating,deep.selfHeatingMonthly],[finance.agency,deep.agencyFeeAmortizedMonthly],
            [finance.discount,deep.freeRentMonthlyDiscount], ...(deep.hasPolicyOffsets ? [[finance.fund,deep.housingFundOffsetMonthly],[finance.tax,deep.iitTaxSavingMonthly]] : [])].map(([label,value])=>
              <div key={label}><dt className="hf-muted">{label}</dt><dd>{value} {finance.perMonth}</dd></div>)}
        </dl>
        <p className="hf-muted mt-3 text-sm">{finance.note} {finance.cashNote}</p>
        {!deep.hasPolicyOffsets && <Link href="/settings#search" className="hf-button min-h-11 mt-2">{finance.setup}</Link>}
        {deep.policyFlags.length > 0 && <ul data-private="" className="mt-3 grid gap-2">{deep.policyFlags.map(flag=><li key={flag}
          className={flag==="public_rental_full_fund" ? "rounded-xl bg-emerald-50 p-3 text-emerald-900" : "border-l-2 border-amber-600 pl-3 text-sm"}>
          {flag==="public_rental_full_fund" && <strong>{finance.fullFund} · </strong>}{finance.flags[flag]}</li>)}</ul>}
        <CashCushion availableCash={preferences.availableCash} initialCashflow={deep.fullInitialCashflow}
          monthlyNetCost={deep.netOutOfPocketMonthly} />
        <BargainingSandbox key={listing.id} listing={listing} preferences={preferences}/>
      </>}
      <details className="hf-city-details">
        <summary>{packCopy.cityDetails(getCityPack(preferences.selectedCityCode).name)}</summary>
        <CityPolicyReferenceCard cityCode={preferences.selectedCityCode} compact />
      </details>
      {cost ? (
        <details className="mt-4"><summary className="min-h-11 content-center cursor-pointer">{finance.basic}</summary>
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
            <ul data-private="" className="mt-4 space-y-1 border-l-2 border-[#a29c70] pl-3 text-sm text-[#625c3d]">
              {costFacts.map(flag => <li key={flag}>{copy.flagLabels[flag]}</li>)}
            </ul>
          )}
        </details>
      ) : (
        <p className="hf-muted mt-3 text-sm">{copy.missingRent}</p>
      )}
    </section>
  );
}

const detailTabs = ["overview", "viewing", "photos", "commute", "notes"] as const;

export function ListingDetailView({ listingId }: ListingDetailViewProps) {
  const router = useRouter();
  const [hash, setHash] = useState("");
  const [search, setSearch] = useState("");
  const pick = buildPortfolioPickHref(search, listingId);
  const pickHint = pick.status === "already_picked" ? localViewingCopy.inBasket
    : pick.status === "limit_reached" ? localViewingCopy.fullBasket : undefined;
  const [photoCount, setPhotoCount] = useState(0);
  const tab = detailTabs.find(id => "#detail-" + id === hash) ?? "overview";
  useEffect(() => {
    const sync = () => {
      setHash(window.location.hash);
      setSearch(window.location.search);
    };
    const timer = window.setTimeout(sync, 0);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [listingId]);
  useEffect(() => {
    let active = true;
    const refresh = () => { void getListingPhotos(listingId).then(photos => { if (active) setPhotoCount(photos.length); }).catch(() => {}); };
    refresh();
    const off = subscribeToListingChanges(refresh);
    return () => { active = false; off(); };
  }, [listingId]);

  const [listing, setListing] = useState<Listing | null>(null);
  const [editing, setEditing] = useState(false);
  function editPayment() {
    window.location.hash = "detail-overview";
    setEditing(true);
    requestAnimationFrame(() => {
      const field = document.getElementById("listing-paymentCycle");
      const group = field?.closest("details");
      if (group) group.open = true;
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: "center" });
    });
  }
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    if (isLoaded && hash === "#detail-research") document.getElementById("detail-research")?.scrollIntoView();
  }, [hash, isLoaded]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  function refreshListingState(id: string) {
    const found = findClientListingById(id);

    setListing(found ?? null);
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
        <h1 className="text-2xl font-semibold">
          {zhCN.listingDetailView.notFound.title}
        </h1>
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

  const cost = calculateListingRealCost(listing);
  const upfront = calculateChinaNetCost(listing)?.fullInitialCashflow ?? cost?.initialCashflow;
  const study = getListingResearch(listing.id);
  const handover = getLeaseHandover(listing.id);
  const viewing = getListingViewingRecord(listing.id);
  const review = getListingContractReview(listing.id);
  const gaps = detectUnverifiedGaps({ listing, research: study, viewing, review });
  const question = pickNextQuestion({ listing, gaps, review, viewing });
  const openChecklist = isListingViewed(listing.status, viewing) ||
    listing.status === "shortlisted" || getListingContractChecklist(listing.id).length > 0 || !!review;
  const sameRent = !!cost && cost.effectiveMonthlyCost === listing.rent;
  const pending = zhCN.common.pending;
  return <div className="hf-detail-layout" data-tab={tab}>
    <aside className="hf-detail-dossier">
      <header className="hf-detail-card">
        <div className="hf-detail-identity">
          {detailTag && <KeyTag tag={detailTag} />}
          <div className="min-w-0 flex-1">
            <p className="hf-muted text-xs">{[listing.district, listing.addressHint].filter(Boolean).join(" / ") || pending}</p>
            <h1>{listing.title}</h1>
          </div>
          <span className="hf-detail-state">{statusText[listing.status]}</span>
        </div>
        {handover && <span className="hf-signed">{handoverCopy.badge} · {handover.leaseStartDate} — {computeLeaseEndDate(handover.leaseStartDate, handover.leaseMonths)}</span>}
        <div className="hf-detail-essentials">
          <div>
            {zhCN.listingDetailView.summaryCards.monthlyRent}
            <strong>{listing.rent === undefined ? pending : keytagCopy.yuan(listing.rent)}</strong>
            {sameRent && <small>{essentials.same}</small>}
          </div>
          {cost && !sameRent ? <div>
            {essentials.base}
            <strong>{keytagCopy.yuan(Math.round(cost.effectiveMonthlyCost))}</strong>
            <small>{essentials.budget}</small>
          </div> : <a href="#detail-commute">
            {essentials.commute}
            <strong>{listing.commuteMinutes === undefined ? pending : listing.commuteMinutes + zhCN.common.minute}</strong>
            {listing.commuteSource && <small>{zhCN.listingCard.commuteSource[listing.commuteSource]}</small>}
          </a>}
          {upfront === undefined
            ? <button type="button" onClick={editPayment}>{essentials.upfront}<b>{essentials.addPayment}</b></button>
            : <div>{essentials.upfront}<strong>{keytagCopy.yuan(Math.round(upfront))}</strong></div>}
          <div>{essentials.space}
            <b>{listing.area === undefined ? pending : listing.area + zhCN.common.sqm} · {listing.layout || pending}</b>
          </div>
        </div>
        {listing.sourceUrl && <a className="hf-detail-source" href={listing.sourceUrl} target="_blank" rel="noreferrer">
          {zhCN.listingDetailView.summaryCards.originalLink} ↗
        </a>}
      </header>
      <QuestionStrip question={question} key={question?.question} />
    </aside>
    <nav aria-label={uiCopy.detailSections.overview} className="hf-detail-tabs">
      {detailTabs.map(id => <a key={id} href={"#detail-" + id} aria-current={tab === id ? "page" : undefined}>
        {localViewingCopy[id]}{id === "photos" && photoCount > 0 && <small> {photoCount}</small>}</a>)}
    </nav>
    <div className="hf-detail-body">
    <div id="detail-overview" hidden={tab !== "overview"} className="hf-detail-section space-y-4">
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
    <div data-private=""><ListingDecisionSummary listing={listing} /></div>
    {!!listing.vetoReasons?.length && <p className="hf-covered">{discreetCopy.count(listing.vetoReasons.length)}</p>}
    <div className="flex gap-2 flex-wrap">
      <button className="hf-button min-h-11" type="button" aria-expanded={editing} onClick={() => {
        window.location.hash = "detail-overview"; setEditing(!editing);
      }}>{editing ? localViewingCopy.collapse : localViewingCopy.edit}</button>
      <AiDecisionBridge mode="detail" initialIds={[listing.id]} />
      <QuickTempListingModal sourceListing={listing} />
      <Link className="hf-button min-h-11" href={pick.href}>{pickHint ?? localViewingCopy.compare}</Link>
    </div>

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
      <ListingResearchPanel key={"research-" + listing.id} listing={listing} record={study} />
      <LeaseHandoverPanel key={listing.id + (handover?.updatedAt ?? "")} listing={listing}
        tagLabel={detailTag?.label} record={handover} active={tab === "overview"} />
      <div id="detail-score"><RentalCostPanel listing={listing} /></div>
      <div className="hf-panel" data-private="">
        <ConfirmationLetter listing={listing} verbalPromises={viewing?.verbalPromises} />
      </div>
      <details className="hf-panel" open={openChecklist}><summary className="min-h-11 cursor-pointer py-3 font-semibold">{localViewingCopy.checklist}</summary>
        <ListingContractChecklist listingId={listing.id} /></details>

        <div className="hf-panel">
          <h2 className="text-xl font-semibold">{uiCopy.compareNext}</h2>
          <p className="hf-muted mt-2 text-sm leading-7">
            {uiCopy.compareNextBody}
          </p>
          <Link href={pick.href} className="hf-button mt-4">
            {pickHint ?? uiCopy.compareNextAction}
          </Link>
        </div>

      <aside className="grid gap-5 md:grid-cols-2">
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

        <details className="hf-panel">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{detailDeleteCopy.more}</summary>
          <p className="hf-muted mb-3 text-sm">{zhCN.listingDetailView.dangerZone.description}</p>
          <button type="button" className="hf-button hf-button-danger" disabled={isDeleting}
            onClick={() => { setDeleteError(""); setDeleteDialogOpen(true); }}>
            {zhCN.listingDetailView.dangerZone.deleteButton}
          </button>
        </details>

    </div>
        <div hidden={tab !== "notes"} id="detail-notes" className="hf-detail-section">
          <ListingNotesPanel
            listingId={listing.id}
            onRatingsSaved={() => {
              refreshListingState(listing.id);
            }}
          />
        </div>

        <div hidden={tab !== "viewing"} id="detail-viewing" className="hf-detail-section">
          <ListingViewingRecordPanel listingId={listing.id} status={listing.status} />
        </div>

        <div hidden={tab !== "photos"} id="detail-photos" className="hf-detail-section">
          {tab === "photos" && <ListingPhotoPanel
            listingId={listing.id}
            listingTitle={listing.title}
          />}
        </div>

        <div hidden={tab !== "commute"} id="detail-commute" className="hf-detail-section">
          <ListingCommutePanel
            key={JSON.stringify([listing.id, listing.district, listing.addressHint, listing.locationRef])}
            listingId={listing.id}
            listingTitle={listing.title}
            addressHint={listing.addressHint}
            locationRef={listing.locationRef}
            district={listing.district}
            commuteMinutes={listing.commuteMinutes}
            commuteSource={listing.commuteSource}
            externalCommute={study?.externalCommute}
          />
          <PoiRadarPanel center={listing.locationRef} title={listing.title}/>
          <Link className="hf-radar-link" href={"/rent-map?listingId=" + encodeURIComponent(listing.id)}>{radarCopy.mapLink}</Link>
        </div>


    </div>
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
    </div>;
}
