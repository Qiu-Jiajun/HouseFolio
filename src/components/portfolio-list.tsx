"use client";

import { PortfolioPeekDrawer } from "./portfolio-peek-drawer";
import { discreetCopy, workspaceCopy } from "@/content/zh-cn";
import { AiDecisionBridge } from "./ai-decision-bridge-modal";

import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { countDemoListings } from "@/lib/local-store/demo-board";
import { DemoBoardAction } from "./demo-board-action";
import { TriageDeckModal } from "./triage-deck-modal";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import { batchCopy, fieldCopy, researchCopy } from "@/content/zh-cn";
import { computeCommunityChannelSpreads } from "@/lib/intake/bundle-merge";
import { getListingResearchRecords } from "@/lib/local-store/listing-research";
import { getListingContractReviews } from "@/lib/local-store/listing-contract-reviews";
import { deriveFieldEvidence, recordedCount, verifiedCount } from "@/lib/evidence/field-evidence";
import { AddListingForm } from "./add-listing-form";
import { cardFacts, ListingCardV3, PickBox, type CardEntry } from "./listing-card-v3";
import { makePortfolioCoverCache } from "./listing-cover";
import { CompareTray } from "./compare-tray";
import { SegmentedFilter, type PortfolioSegment } from "./ui/segmented-filter";
import { Icon } from "./ui/icon";
import { KeyTag } from "./ui/key-tag";
import { Modal } from "./ui/modal";
import { decisionLabels, decisionPreferencesCopy as prefsCopy, keytagCopy as copy, quickPasteIntakeCopy as intake, shellCopy, uiCopy, zhCN } from "@/content/zh-cn";
import { filterListings, sortListings, type ListingSortKey, type PortfolioFilters } from "@/lib/algorithm/portfolio";
import { evaluateListingThresholdState, hasActiveThresholdPreferences } from "@/lib/algorithm/veto";
import { portfolioSegmentCounts } from "@/lib/keytag/listing-axes";
import { createVersionedSnapshotStore } from "@/lib/keytag/versioned-snapshot";
import { getLeaseHandovers } from "@/lib/local-store/lease-handovers";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { getListingViewingRecords } from "@/lib/local-store/listing-viewing-records";
import { getUserPreferences, type UserDecisionPreferences } from "@/lib/local-store/user-preferences";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";

function readPortfolio() {
  try {
    const listings = getAllClientListings();
    const preferences = getUserPreferences();
    const tags = getListingTagMap(listings);
    const records = new Map(getListingViewingRecords().map(record => [record.listingId, record]));
    const research = new Map(getListingResearchRecords().map(row => [row.listingId, row]));
    const reviews = new Map(getListingContractReviews().map(row => [row.listingId, row]));
    const spreads = computeCommunityChannelSpreads(listings, [...research.values()]);
    const entries = new Map(listings.map(listing => {
      const record = records.get(listing.id) ?? null;
      const study = research.get(listing.id);
      const evidence = deriveFieldEvidence(listing, study, record, reviews.get(listing.id));
      return [listing.id, { listing, tag: tags.get(listing.id)!, record, research: study,
        spread: spreads.get(listing.id),
        threshold: evaluateListingThresholdState(listing, preferences, { minutes: listing.commuteMinutes }).state,
        recorded: recordedCount(evidence), verified: verifiedCount(evidence) }];
    }));
    const signedIds = new Set(getLeaseHandovers().map(record => record.listingId));
    return { listings, entries, signedIds, preferences, counts: portfolioSegmentCounts(listings) };
  } catch { return "error" as const; }
}
const store = createVersionedSnapshotStore(readPortfolio, subscribeToListingChanges);
const cf = zhCN.portfolioFilters;
const sortOptions = zhCN.portfolioList.sortOptions;
const columns = Object.keys(copy.columns) as (keyof typeof copy.columns)[];
type Column = typeof columns[number];

function changeQuery(name: string, values: string[]) {
  const url = new URL(window.location.href);
  url.searchParams.delete(name);
  values.forEach(value => url.searchParams.append(name, value));
  window.history.replaceState(null, "", url);
}

function preferenceSummary(p: UserDecisionPreferences) {
  return [p.maxMonthlyCost && copy.budgetCap(p.maxMonthlyCost), p.maxCommuteMinutes && copy.commuteCap(p.maxCommuteMinutes),
    p.requireCivilUtilities && prefsCopy.requireCivilUtilities, p.requireElevator && prefsCopy.requireElevator, p.excludeSublease && prefsCopy.excludeSublease
  ].filter(Boolean).join(" · ") || copy.noPrefs;
}

function Loading() {
  return <div className="kt-grid" aria-busy="true" aria-label={uiCopy.loading}><div className="hf-skeleton" /><div className="hf-skeleton" /><span className="sr-only" role="status">{uiCopy.loading}</span></div>;
}

function listingSummary(listing: CardEntry["listing"]) {
  return listing.anchorSummary && <small className="block">{listing.anchorSummary}</small>;
}

const denseQuery = "(max-width: 767px)";
function subscribeDense(change: () => void) {
  const query = window.matchMedia(denseQuery);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

function tableRows(entries: CardEntry[], sort: { column: Column; descending: boolean } | null) {
  const rows = entries.map(entry => {
    const { listing, tag } = entry;
    const facts = cardFacts(entry);
    const real = facts.rent.kind === "rent" ? facts.rent.realMonthly ?? facts.rent.rent : undefined;
    const values = { tag: tag.no, title: listing.title, district: listing.district || undefined, rent: listing.rent, real,
      commute: listing.commuteMinutes, progress: facts.progress, rating: facts.rating, warning: listing.vetoReasons?.length ?? 0 };
    return { entry, facts, values };
  });
  if (sort) rows.sort((a, b) => {
    const x = a.values[sort.column], y = b.values[sort.column];
    if (x === undefined) return y === undefined ? 0 : 1;
    if (y === undefined) return -1;
    const delta = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "zh-CN");
    return sort.descending ? -delta : delta;
  });
  return rows;
}

function TableView({ entries, rows, picked, toggle, sort, setSort, peekId, onPeek }: {
  rows: ReturnType<typeof tableRows>; peekId?: string; onPeek: (id?: string) => void;
  entries: CardEntry[]; picked: string[]; toggle: (id: string) => void;
  sort: { column: Column; descending: boolean } | null; setSort: (column: Column) => void;
}) {
  const dense = useSyncExternalStore(subscribeDense, () => window.matchMedia(denseQuery).matches, () => false);
  if (dense) return <ul className="kt-dense-list" aria-label={copy.list}>
    {entries.map(entry => {
      const { listing, recorded, verified } = entry;
      const { rent, axes, href, progress, commute } = cardFacts(entry);
      const selected = picked.includes(listing.id);
      const warning = !!listing.vetoReasons?.length;
      const status = axes.decision === "considering" ? progress : copy.segments[axes.decision];
      return <li key={listing.id} className="kt-dense-row" data-selected={selected} data-listing-id={listing.id}>
        <Link href={{ pathname: href, query: { pick: picked, view: "list" } }}>
          <KeyTag tag={entry.tag} small />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <strong className="truncate">{listing.title}</strong>
              <small data-warning={warning}>{warning ? copy.overLimit : status}</small>
            </div>
            <div className="kt-dense-cost">
              <b>{rent.kind === "rent" ? copy.columns.real + " " + copy.yuan(rent.realMonthly ?? rent.rent) : copy.rentMissing}</b>
              <span>{copy.first} {rent.kind === "rent" && rent.firstPayment !== undefined ? copy.yuan(rent.firstPayment) : copy.pending}</span>
            </div>
            <div className="kt-dense-note">
              <span>{listing.commuteMinutes === undefined ? commute : copy.columns.commute + " " + commute}</span>
              {recorded !== undefined && verified !== undefined && <span>{researchCopy.compact(recorded, verified)}</span>}
            </div>
          </div>
        </Link>
        <PickBox compact entry={entry} selected={selected} disabled={picked.length >= 4 && !selected} onPick={toggle} />
      </li>;
    })}
  </ul>;

  return <div className="kt-table-scroll" tabIndex={0} role="region" aria-label={copy.list}><table className="kt-table">
    <thead><tr><th>{shellCopy.compare}</th>{columns.map(k => <th key={k} aria-sort={sort?.column === k ? sort.descending ? "descending" : "ascending" : undefined}>
      <button type="button" onClick={() => setSort(k)}>{copy.columns[k]} {sort?.column === k ? sort.descending ? "↓" : "↑" : "↕"}</button></th>)}</tr></thead>
    <tbody>{rows.map(({ entry, facts, values }) => <tr key={entry.listing.id} data-listing-id={entry.listing.id}>
      <td><button type="button" className="kt-peek-trigger" aria-expanded={peekId === entry.listing.id}
        onClick={() => onPeek(peekId === entry.listing.id ? undefined : entry.listing.id)}>{workspaceCopy.peek}</button>
        <PickBox entry={entry} selected={picked.includes(entry.listing.id)} disabled={picked.length >= 4 && !picked.includes(entry.listing.id)} onPick={toggle} /></td>
      <td><KeyTag tag={entry.tag} small /></td><td><Link href={{pathname: facts.href, query: {pick: picked, view: "list"}}}>{entry.listing.title}</Link></td><td>{values.district || "—"}</td>
      <td>{values.rent === undefined ? copy.rentMissing : copy.yuan(values.rent)}</td><td>{facts.rent.kind === "rent" && facts.rent.realMonthly !== undefined ? copy.yuan(facts.rent.realMonthly) : "—"}</td><td>{facts.commute}{listingSummary(entry.listing)}</td>
      <td>{facts.progress}{facts.axes.incomplete && " · " + copy.incomplete}{facts.axes.decision !== "considering" && " · " + copy.segments[facts.axes.decision]}</td>
      <td>{facts.ratingLabel} {facts.rating ? facts.rating + "/5" : "—"}</td>
      <td>{values.warning > 0 && <span className="hf-covered">{discreetCopy.count(values.warning)}</span>}{values.warning > 0 && <span className="kt-table-warning" title={entry.listing.vetoReasons?.[0]}><Icon name="warning" /><span className="sr-only">{entry.listing.vetoReasons?.[0]}</span></span>}</td>
    </tr>)}</tbody>
  </table></div>;
}

function Workbench() {
  const search = useSearchParams();
  const [attempt, setAttempt] = useState(0);
  const source = useMemo(() => attempt === 0 ? store : createVersionedSnapshotStore(readPortfolio, subscribeToListingChanges), [attempt]);
  const snapshot = useSyncExternalStore(source.subscribe, source.getSnapshot, source.getServerSnapshot);
  const data = snapshot && snapshot !== "error" ? snapshot : null;
  const [deck, setDeck] = useState<CardEntry[] | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [segment, setSegment] = useState<PortfolioSegment>("active");
  const [sortKey, setSortKey] = useState<ListingSortKey>("priorityFirst");
  const [peekId, setPeekId] = useState<string>();
  const [tableSort, setTableSort] = useState<{ column: Column; descending: boolean } | null>(null);
  const [criteria, setCriteria] = useState<PortfolioFilters>({});
  const [matchesOnly, setMatchesOnly] = useState(false);
  const [draft, setDraft] = useState<PortfolioFilters>({});
  const [draftExclude, setDraftExclude] = useState(false);
  const hasRules = !!data && hasActiveThresholdPreferences(data.preferences);
  const exclude = hasRules && matchesOnly;
  const [cache, setCache] = useState(makePortfolioCoverCache);
  useEffect(() => {
    const refreshCovers = () => setCache(makePortfolioCoverCache());
    window.addEventListener("focus", refreshCovers);
    return () => { window.removeEventListener("focus", refreshCovers); cache.clear(); };
  }, [cache]);
  const listView = search.get("view") === "list";
  const rawPicks = search.getAll("pick");
  const ids = rawPicks.flatMap(raw => data?.entries.has(raw) ? [raw] : raw.split(","));
  const picked = [...new Set(ids.filter(id => data?.entries.has(id)))].slice(0, 4);
  const normalized = JSON.stringify(picked);
  const needsPrune = !!data && (ids.length !== picked.length || ids.some((id, i) => id !== picked[i]));
  useEffect(() => { if (needsPrune) changeQuery("pick", JSON.parse(normalized)); }, [needsPrune, normalized]);
  function toggle(id: string) {
    if (picked.includes(id)) changeQuery("pick", picked.filter(p => p !== id));
    else if (picked.length < 4) changeQuery("pick", [...picked, id]);
  }
  function results(filters: PortfolioFilters, hideViolations: boolean) {
    return filterListings(data?.listings ?? [], filters).filter(l => (
      segment === "rejected" ? l.status === "rejected" : segment === "prioritized" ? l.status === "shortlisted" : l.status !== "rejected"
    ) && (!hideViolations || data?.entries.get(l.id)?.threshold !== "violated"));
  }
  const visible = sortListings(results(criteria, exclude), sortKey);
  const entries = visible.map(l => data!.entries.get(l.id)!);
  const rows = listView ? tableRows(entries, tableSort) : [];
  const candidates = entries.filter(({ listing, record }) =>
    !isListingViewed(listing.status, record) && (listing.status === "draft" || listing.status === "watching"));
  const draftCount = filterOpen ? results(draft, hasRules && draftExclude).length : 0;
  const rents = visible.flatMap(l => l.rent === undefined ? [] : [l.rent]);
  const average = rents.length ? copy.yuan(Math.round(rents.reduce((sum,r) => sum + r, 0) / rents.length)) : zhCN.common.pending;
  const districts = [...new Set(data?.listings.map(l => l.district).filter(Boolean))].sort();
  const filterCount = Object.values(criteria).filter(v => v !== "" && v !== undefined && v !== false).length + Number(exclude);
  const updateDraft = (patch: PortfolioFilters) => setDraft(current => ({ ...current, ...patch }));
  function openFilters() {
    setDraft(criteria);
    setDraftExclude(exclude);
    setFilterOpen(true);
  }
  function applyFilters() {
    setCriteria({ ...draft, keyword: draft.keyword?.trim() });
    setMatchesOnly(hasRules && draftExclude);
    setFilterOpen(false);
  }
  const reset = () => { setCriteria({}); setMatchesOnly(false); };
  const prefs = data && preferenceSummary(data.preferences);
  return <section className="kt-workbench">
    <header className="kt-heading"><div><h1>{shellCopy.portfolio}</h1>
      {data && <p>{copy.summary(data.counts.active, data.counts.prioritized)}</p>}
    </div><div className="kt-view" role="group" aria-label={copy.view}>
      <button id="kt-cards-view" type="button" aria-label={copy.cards} title={copy.cards} aria-pressed={!listView} onClick={() => changeQuery("view", [])}><Icon name="grid" /></button>
      <button type="button" aria-label={copy.list} title={copy.list} aria-pressed={listView} onClick={() => changeQuery("view", ["list"])}><Icon name="list" /></button>
    </div></header>
    {data && countDemoListings(data.listings) > 0 && <DemoBoardAction count={countDemoListings(data.listings)} />}
    <div className="kt-intake"><Link href="/portfolio/new?mode=batch" className="hf-button" aria-label={batchCopy.tab} title={batchCopy.tab}><Icon name="portfolio" /><span>{batchCopy.tab}</span></Link><button className="hf-button" type="button" aria-expanded={quickOpen} aria-label={quickOpen ? intake.close : intake.heading} title={quickOpen ? intake.close : intake.heading} aria-controls="kt-intake" onClick={() => setQuickOpen(!quickOpen)}><Icon name="paste" /><span>{quickOpen ? intake.close : intake.heading}</span></button></div>
    <div id="kt-intake">{quickOpen && <AddListingForm compact />}</div>
    {snapshot === null ? <Loading /> : !data ? <div className="hf-panel"><p role="alert">{uiCopy.loadError}</p><button className="hf-button" type="button" onClick={() => setAttempt(a => a + 1)}>{uiCopy.retry}</button></div> :
      !data.listings.length ? <div className="kt-empty"><Icon name="plan" /><h2>{uiCopy.emptyTitle}</h2><p>{uiCopy.emptyBody}</p><Link className="hf-button hf-button-primary" href="/portfolio/new">{zhCN.portfolioList.empty.action}</Link><DemoBoardAction /></div> :
      <>
        {deck && <TriageDeckModal entries={deck} onClose={() => setDeck(null)} />}
        <div className="kt-tools">
          {candidates.length >= 5 && <button className="hf-button min-h-11" onClick={() => setDeck(candidates)}>{fieldCopy.triage} ({candidates.length})</button>}
          <SegmentedFilter value={segment} onChange={setSegment} counts={data.counts} />
          <button className="hf-button" type="button" aria-haspopup="dialog" onClick={openFilters}><Icon name="filter" />{copy.filter}{filterCount > 0 && " " + filterCount}</button>
          <label className="kt-sort"><span className="sr-only">{zhCN.portfolioList.controls.sortBy}</span>
            <select value={sortKey} onChange={e => { setSortKey(e.target.value as ListingSortKey); setTableSort(null); }}>{Object.entries(sortOptions).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        </div>
        <div className="kt-quick-filters" role="group" aria-label={cf.quick}>
          {([["", cf.allRentals], ["entire", cf.entire], ["shared", cf.shared]] as const).map(([value, label]) =>
            <button type="button" key={value} aria-pressed={(criteria.rentalType ?? "") === value}
              onClick={() => setCriteria({ ...criteria, rentalType: value || undefined })}>{label}</button>)}
          <button type="button" disabled={!hasRules} aria-pressed={exclude} className="disabled:opacity-60"
            onClick={() => setMatchesOnly(value => !value)}>{cf.matchesOnly}</button>
          {!hasRules && <Link href="/settings#search" className="hf-muted inline-flex min-h-11 items-center text-sm underline">{cf.noRules}</Link>}
        </div>
        {filterCount > 0 && <div className="mt-2 flex flex-wrap items-center gap-x-3 rounded-xl bg-[var(--brand-soft)] px-3 text-sm text-[var(--brand)]">
          <strong>{cf.active(filterCount)}</strong>
          <button type="button" className="min-h-11 underline" onClick={reset}>{cf.clear}</button>
          {exclude && <span className="py-1">{cf.incomplete}</span>}
        </div>}
        <div className="kt-info"><p role="status">{uiCopy.visible} {visible.length}/{data.listings.length} · {uiCopy.average} {average}
          {rents.length > 0 && rents.length < visible.length && cf.priced(rents.length, visible.length)}</p>
          <p><span data-private="">{decisionLabels.title} · {prefs}</span><span className="hf-covered">{discreetCopy.funds}</span> <Link href="/settings#search">{copy.edit}</Link></p>
          <AiDecisionBridge mode="portfolio" initialIds={picked} />
        </div>
        <Modal open={filterOpen} titleId="kt-filter-title" onClose={() => setFilterOpen(false)}>
          <section className="kt-filter"><h2 id="kt-filter-title">{copy.filter}</h2>
            <label>{cf.keyword}<input data-modal-autofocus className="hf-field" type="text" inputMode="search" role="searchbox" value={draft.keyword ?? ""} placeholder={cf.keywordHint} onChange={e => updateDraft({keyword:e.target.value})} /></label>
            <label data-private="">{cf.budget}<input className="hf-field" type="number" min={0} value={draft.maxMonthlyCost ?? ""} onChange={e => updateDraft({maxMonthlyCost: e.target.value ? e.target.valueAsNumber : undefined})} /></label>
            <label>{cf.district}<select className="hf-field" value={draft.district ?? ""} onChange={e => updateDraft({district:e.target.value})}><option value="">{cf.all}</option>{districts.map(d => <option key={d}>{d}</option>)}</select></label>
            <label>{cf.rentalType}<select className="hf-field" value={draft.rentalType ?? ""} onChange={e => updateDraft({rentalType:e.target.value as PortfolioFilters["rentalType"]})}><option value="">{cf.all}</option><option value="entire">{cf.entire}</option><option value="shared">{cf.shared}</option></select></label>
            <div className="kt-filter-checks">
              <label><input type="checkbox" checked={!!draft.civilUtilities} onChange={e => updateDraft({civilUtilities:e.target.checked})} />{cf.civil}</label>
              <label><input type="checkbox" checked={!!draft.elevator} onChange={e => updateDraft({elevator:e.target.checked})} />{cf.elevator}</label>
              <label><input type="checkbox" disabled={!hasRules} checked={hasRules && draftExclude} onChange={e => setDraftExclude(e.target.checked)} />{cf.matchesOnly}</label>
            </div>
            <p><span data-private="">{decisionLabels.title} · {prefs}</span><span className="hf-covered">{discreetCopy.funds}</span> <Link href="/settings#search">{copy.edit}</Link></p>
            <div className="kt-filter-actions">
              <button type="button" className="hf-button" onClick={() => setFilterOpen(false)}>{cf.cancel}</button>
              <button type="button" className="hf-button" onClick={() => { setDraft({}); setDraftExclude(false); }}>{cf.clearDraft}</button>
              <button type="button" className="hf-button hf-button-primary" onClick={applyFilters}>{cf.apply(draftCount)}</button>
            </div>
          </section>
        </Modal>
        {!visible.length ? <div className="kt-empty"><h2>{uiCopy.noResults}</h2><p>{uiCopy.noResultsBody}</p><button type="button" className="hf-button" onClick={() => { reset(); setSegment("active"); }}>{uiCopy.resetFilters}</button></div> :
          listView ? <TableView entries={entries} rows={rows} peekId={peekId} onPeek={setPeekId} picked={picked} toggle={toggle} sort={tableSort} setSort={column => setTableSort({column, descending: tableSort?.column === column && !tableSort.descending})} /> :
          <div className="kt-grid">{visible.map(l => <div key={l.id} data-listing-id={l.id}><ListingCardV3 peeking={peekId === l.id} onPeek={setPeekId} signed={data.signedIds.has(l.id)} entry={data.entries.get(l.id)!} cache={cache} picked={picked}
            selected={picked.includes(l.id)} disabled={picked.length >= 4 && !picked.includes(l.id)} onPick={toggle} /></div>)}</div>}
        <PortfolioPeekDrawer entries={listView ? rows.map(row => row.entry) : entries} peekId={peekId}
          setPeekId={setPeekId} picked={picked} toggle={toggle} listView={listView} />
        <CompareTray entries={picked.map(id => data.entries.get(id)!)} onRemove={toggle} onClear={() => changeQuery("pick", [])} />
      </>}
  </section>;
}

export function PortfolioList() {
  return <Suspense fallback={<Loading />}><Workbench /></Suspense>;
}
