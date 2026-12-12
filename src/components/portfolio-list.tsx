"use client";

import { discreetCopy } from "@/content/zh-cn";
import { AiDecisionBridge } from "./ai-decision-bridge-modal";

import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { countDemoListings } from "@/lib/local-store/demo-board";
import { DemoBoardAction } from "./demo-board-action";
import { TriageDeckModal } from "./triage-deck-modal";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import { batchCopy, fieldCopy } from "@/content/zh-cn";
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
        recorded: recordedCount(evidence), verified: verifiedCount(evidence) }];
    }));
    const signedIds = new Set(getLeaseHandovers().map(record => record.listingId));
    return { listings, entries, signedIds, preferences: getUserPreferences(), counts: portfolioSegmentCounts(listings) };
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

function TableView({ entries, picked, toggle, sort, setSort }: {
  entries: CardEntry[]; picked: string[]; toggle: (id: string) => void;
  sort: { column: Column; descending: boolean } | null; setSort: (column: Column) => void;
}) {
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
  return <div className="kt-table-scroll" tabIndex={0} role="region" aria-label={copy.list}><table className="kt-table">
    <thead><tr><th>{shellCopy.compare}</th>{columns.map(k => <th key={k} aria-sort={sort?.column === k ? sort.descending ? "descending" : "ascending" : undefined}>
      <button type="button" onClick={() => setSort(k)}>{copy.columns[k]} {sort?.column === k ? sort.descending ? "↓" : "↑" : "↕"}</button></th>)}</tr></thead>
    <tbody>{rows.map(({ entry, facts, values }) => <tr key={entry.listing.id} data-listing-id={entry.listing.id}>
      <td><PickBox entry={entry} selected={picked.includes(entry.listing.id)} disabled={picked.length >= 4 && !picked.includes(entry.listing.id)} onPick={toggle} /></td>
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
  const candidates = [...(data?.entries.values() ?? [])].filter(({ listing, record }) =>
    !isListingViewed(listing.status, record) && (listing.status === "draft" || listing.status === "watching"));
  const [quickOpen, setQuickOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [segment, setSegment] = useState<PortfolioSegment>("active");
  const [sortKey, setSortKey] = useState<ListingSortKey>("priorityFirst");
  const [tableSort, setTableSort] = useState<{ column: Column; descending: boolean } | null>(null);
  const [criteria, setCriteria] = useState<PortfolioFilters>({});
  const [matchesOnly, setMatchesOnly] = useState(false);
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
  const filtered = filterListings(data?.listings ?? [], criteria).filter(l => (
    segment === "rejected" ? l.status === "rejected" : segment === "prioritized" ? l.status === "shortlisted" : l.status !== "rejected"
  ) && (!matchesOnly || !l.vetoReasons?.length));
  const visible = sortListings(filtered, sortKey);
  const rents = visible.flatMap(l => l.rent === undefined ? [] : [l.rent]);
  const average = rents.length ? copy.yuan(Math.round(rents.reduce((sum,r) => sum + r, 0) / rents.length)) : zhCN.common.pending;
  const districts = [...new Set(data?.listings.map(l => l.district).filter(Boolean))].sort();
  const filterCount = Object.values(criteria).filter(v => v !== "" && v !== undefined && v !== false).length + Number(matchesOnly);
  const update = (patch: PortfolioFilters) => setCriteria(c => ({ ...c, ...patch }));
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
          <button className="hf-button" type="button" aria-haspopup="dialog" onClick={() => setFilterOpen(true)}><Icon name="filter" />{copy.filter}{filterCount > 0 && " " + filterCount}</button>
          <label className="kt-sort"><span className="sr-only">{zhCN.portfolioList.controls.sortBy}</span>
            <select value={sortKey} onChange={e => { setSortKey(e.target.value as ListingSortKey); setTableSort(null); }}>{Object.entries(sortOptions).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        </div>
        <div className="kt-quick-filters" role="group" aria-label={cf.quick}>
          {([["", cf.allRentals], ["entire", cf.entire], ["shared", cf.shared]] as const).map(([value, label]) =>
            <button type="button" key={value} aria-pressed={(criteria.rentalType ?? "") === value}
              onClick={() => update({ rentalType: value || undefined })}>{label}</button>)}
          <button type="button" aria-pressed={matchesOnly} onClick={() => setMatchesOnly(value => !value)}>{cf.matchesOnly}</button>
        </div>
        <div className="kt-info"><p role="status">{uiCopy.visible} {visible.length}/{data.listings.length} · {uiCopy.average} {average}</p>
          <p><span data-private="">{decisionLabels.title} · {prefs}</span><span className="hf-covered">{discreetCopy.funds}</span> <Link href="/settings#search">{copy.edit}</Link></p>
          <AiDecisionBridge mode="portfolio" initialIds={picked} />
        </div>
        <Modal open={filterOpen} titleId="kt-filter-title" onClose={() => setFilterOpen(false)}>
          <section className="kt-filter"><h2 id="kt-filter-title">{copy.filter}</h2>
            <label>{cf.keyword}<input data-modal-autofocus className="hf-field" type="text" inputMode="search" role="searchbox" value={criteria.keyword ?? ""} placeholder={cf.keywordHint} onChange={e => update({keyword:e.target.value})} /></label>
            <label data-private="">{cf.budget}<input className="hf-field" type="number" min={0} value={criteria.maxMonthlyCost ?? ""} onChange={e => update({maxMonthlyCost: e.target.value ? e.target.valueAsNumber : undefined})} /></label>
            <label>{cf.district}<select className="hf-field" value={criteria.district ?? ""} onChange={e => update({district:e.target.value})}><option value="">{cf.all}</option>{districts.map(d => <option key={d}>{d}</option>)}</select></label>
            <label>{cf.rentalType}<select className="hf-field" value={criteria.rentalType ?? ""} onChange={e => update({rentalType:e.target.value as PortfolioFilters["rentalType"]})}><option value="">{cf.all}</option><option value="entire">{cf.entire}</option><option value="shared">{cf.shared}</option></select></label>
            <div className="kt-filter-checks">
              <label><input type="checkbox" checked={!!criteria.civilUtilities} onChange={e => update({civilUtilities:e.target.checked})} />{cf.civil}</label>
              <label><input type="checkbox" checked={!!criteria.elevator} onChange={e => update({elevator:e.target.checked})} />{cf.elevator}</label>
              <label><input type="checkbox" checked={matchesOnly} onChange={e => setMatchesOnly(e.target.checked)} />{decisionLabels.only}</label>
            </div>
            <p><span data-private="">{decisionLabels.title} · {prefs}</span><span className="hf-covered">{discreetCopy.funds}</span> <Link href="/settings#search">{copy.edit}</Link></p>
            <div className="kt-filter-actions"><button type="button" className="hf-button" onClick={reset}>{cf.clear}</button><button type="button" className="hf-button hf-button-primary" onClick={() => setFilterOpen(false)}>{copy.apply} ({visible.length})</button></div>
          </section>
        </Modal>
        {!visible.length ? <div className="kt-empty"><h2>{uiCopy.noResults}</h2><p>{uiCopy.noResultsBody}</p><button type="button" className="hf-button" onClick={() => { reset(); setSegment("active"); }}>{uiCopy.resetFilters}</button></div> :
          listView ? <TableView entries={visible.map(l => data.entries.get(l.id)!)} picked={picked} toggle={toggle} sort={tableSort} setSort={column => setTableSort({column, descending: tableSort?.column === column && !tableSort.descending})} /> :
          <div className="kt-grid">{visible.map(l => <div key={l.id} data-listing-id={l.id}><ListingCardV3 signed={data.signedIds.has(l.id)} entry={data.entries.get(l.id)!} cache={cache} picked={picked}
            selected={picked.includes(l.id)} disabled={picked.length >= 4 && !picked.includes(l.id)} onPick={toggle} /></div>)}</div>}
        <CompareTray entries={picked.map(id => data.entries.get(id)!)} onRemove={toggle} onClear={() => changeQuery("pick", [])} />
      </>}
  </section>;
}

export function PortfolioList() {
  return <Suspense fallback={<Loading />}><Workbench /></Suspense>;
}
