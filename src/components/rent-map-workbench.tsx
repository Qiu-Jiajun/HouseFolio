"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { mapPivotCopy as c, rentMapCopy as old } from "@/content/zh-cn";
import { useSelectedCityCode } from "./use-selected-city";
import { LocationMapPicker } from "./location-map-picker";
import { RentMapCanvas } from "./rent-map-canvas";
import { RentMapSheet } from "./rent-map-sheet";
import { PoiRadarPanel } from "./poi-radar-panel";
import { KeyTag } from "./ui/key-tag";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { getUserPreferences } from "@/lib/local-store/user-preferences";
import { loadCommuteResults, upsertCommuteResult } from "@/lib/local-store/commute-results";
import { batchListingNotifications, subscribeToListingChanges } from "@/lib/local-store/change-events";
import { addWorkLocation, loadWorkLocations, updateWorkLocationPosition } from "@/lib/local-store/work-locations";
import { updateListingLocation } from "@/lib/local-store/listings";
import { DEFAULT_COMMUTE_DEPARTURE_TIME } from "@/lib/lbs/commute-schedule";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { calculateMapCommute, RentMapRequestError } from "@/lib/rent-map/client";
import { computeDualAnchorCorridor, evaluateDualCommuteIntersection } from "@/lib/rent-map/commute-intersection";
import { buildRentMapStatusSummary } from "@/lib/rent-map/map-summary";
import { buildMapRouteKey, hydrateMapRoutesFromStore, resolveDefaultAnchorLimit, resolveMapLimitOptions } from "@/lib/rent-map/commute-hydration";
import type { CalculateCommuteResult } from "@/lib/lbs/provider";
import { getTransitReferenceRange } from "@/lib/rent-map/map-view";
import type { AmapPolygonPath } from "@/lib/lbs/amap-js-api-loader";
import type { SheetSnap } from "@/lib/rent-map/sheet-state";
import type { MapCommute, MapTravelMode } from "@/types/rent-map";
import type { Listing } from "@/types/listing";
import { isMapLocationRef, type MapLocationRef } from "@/types/map-location";
import type { WorkLocation } from "@/types/work-location";

type Side = "A" | "B";
const sides: Side[] = ["A", "B"];
type Anchor = { id: string; mode: MapTravelMode; limit: number; time: string };
const initial: Anchor = { id: "", mode: "transit", limit: resolveDefaultAnchorLimit(), time: DEFAULT_COMMUTE_DEPARTURE_TIME };
type RouteJob = { key: string; origin: MapLocationRef; destination: MapLocationRef; anchor: Anchor;
  targets: { listingId: string; anchorId: string; anchorName: string }[] };
type Picker = { side: Side; existingId?: string } | { listing: Listing };

export function RentMapWorkbench({ initialListingId = "" }: { initialListingId?: string }) {
  const city = useSelectedCityCode();
  return <CityWorkbench key={city + ":" + initialListingId} city={city} initialId={initialListingId}/>;
}

function CityWorkbench({ city, initialId }: { city: string; initialId: string }) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [tags, setTags] = useState<ReturnType<typeof getListingTagMap>>(new Map());
  const [work, setWork] = useState<WorkLocation[]>([]);
  const [anchors, setAnchors] = useState({ A: initial, B: initial });
  const [hoveredId, setHovered] = useState<string>();
  const activeRow = useRef<HTMLButtonElement>(null);
  const [selectedId, setSelected] = useState(initialId);
  const [midOnly, setMidOnly] = useState(false);
  const [snap, setSnap] = useState<SheetSnap>(initialId ? "half" : "peek");
  const [sheetHeight, setSheetHeight] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const beforeFilters = useRef<SheetSnap>("peek");
  const [budget, setBudget] = useState("");
  const [rental, setRental] = useState("");
  const [layout, setLayout] = useState("");
  const [only, setOnly] = useState(false);
  const [picker, setPicker] = useState<Picker>();
  const [storedResults, setStoredResults] = useState<ReturnType<typeof loadCommuteResults>>([]);
  const [defaults, setDefaults] = useState({ limit: initial.limit, time: initial.time });
  const [saveFailed, setSaveFailed] = useState(false);
  const [calculated, setCalculated] = useState<Record<string, MapCommute>>({});
  const [ranges, setRanges] = useState<Record<string, AmapPolygonPath[]>>({});
  const [rangeBusy, setRangeBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    let previousTime = "";
    let previousLimit: number | undefined;
    function refresh() {
      const all = getAllClientListings(), locations = loadWorkLocations();
      setTags(getListingTagMap(all)); setListings(all.filter(item => item.status !== "rejected")); setWork(locations);
      const preferences = getUserPreferences();
      const defaultTime = preferences.defaultCommuteDepartureTime ?? DEFAULT_COMMUTE_DEPARTURE_TIME;
      const limit = resolveDefaultAnchorLimit(preferences.maxCommuteMinutes);
      setDefaults({ time: defaultTime, limit });
      setStoredResults(loadCommuteResults());
      const applyLimit = limit !== previousLimit;
      previousLimit = limit;
      const applyTime = defaultTime !== previousTime;
      previousTime = defaultTime;
      setAnchors(prev => ({
        A: { ...prev.A, id: locations.some(l => l.id === prev.A.id) ? prev.A.id : locations.find(l => isMapLocationRef(l.locationRef))?.id ?? "",
          time: applyTime ? defaultTime : prev.A.time, limit: applyLimit ? limit : prev.A.limit },
        B: { ...prev.B, id: locations.some(l => l.id === prev.B.id) ? prev.B.id : "",
          time: applyTime ? defaultTime : prev.B.time, limit: applyLimit ? limit : prev.B.limit },
      }));
    }
    const timer = setTimeout(refresh, 0);
    const off = subscribeToListingChanges(refresh);
    return () => { clearTimeout(timer); off(); controller.current?.abort(); };
  }, []);

  // Stored records have no departure time. Manual time changes need a separate route.
  const routes = useMemo(() => ({
    ...hydrateMapRoutesFromStore({ city, listings, workLocations: work, storedResults, anchors: {
      A: { ...anchors.A, time: defaults.time }, B: { ...anchors.B, time: defaults.time },
    } }),
    ...calculated,
  }), [city, listings, work, anchors, defaults.time, storedResults, calculated]);
  const selectedWork = (side: Side) => work.find(l => l.id === anchors[side].id);
  const locations = { A: selectedWork("A")?.locationRef, B: selectedWork("B")?.locationRef };
  const hasB = Boolean(anchors.B.id);
  const corridor = locations.A && locations.B && computeDualAnchorCorridor(locations.A, locations.B);
  function job(listing: Listing, side: Side): RouteJob | undefined {
    const origin = listing.locationRef, target = selectedWork(side), anchor = anchors[side];
    const destination = target?.locationRef;
    if (!target || !isMapLocationRef(origin) || !isMapLocationRef(destination)) return;
    const key = buildMapRouteKey(city, origin, destination, anchor.mode, anchor.time);
    return { key, origin, destination, anchor, targets: [{ listingId: listing.id, anchorId: target.id, anchorName: target.name }] };
  }
  function result(listing: Listing, side: Side) {
    const route = job(listing, side);
    return route ? routes[route.key] : undefined;
  }
  const candidates = listings.map(listing => ({ listing, cost: calculateListingRealCost(listing)?.effectiveMonthlyCost,
    minutesA: result(listing, "A")?.durationMinutes, minutesB: result(listing, "B")?.durationMinutes }));
  const evaluated = evaluateDualCommuteIntersection(candidates, { limitA: anchors.A.limit, limitB: anchors.B.limit, hasAnchorB: hasB });
  const filtered = evaluated.filter(({ listing, cost }) => (!rental || listing.rentalType === rental) && (!layout || listing.layout.includes(layout))
    && (!budget || (cost !== undefined && cost <= Number(budget))));
  const visible = filtered.filter(row => !only || row.status === "intersection");
  const selected = evaluated.find(row => row.listing.id === selectedId);
  const summary = buildRentMapStatusSummary({
    rows: (only && visible.length ? visible : filtered).map(({ listing, minutesA, minutesB, status }) => ({
      located: isMapLocationRef(listing.locationRef), minutesA, minutesB, status,
    })),
    hasAnchor: isMapLocationRef(locations.A) && (!hasB || isMapLocationRef(locations.B)),
    dual: hasB,
  });
  useEffect(() => {
    if (selectedId && !filterOpen && snap !== "peek") {
      const row = activeRow.current, scroller = row?.closest(".hf-sheet-scroll");
      if (row && scroller) scroller.scrollBy({
        top: row.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8, behavior: "smooth",
      });
    }
  }, [selectedId, filterOpen, snap, listings]);

  function choose(id: string) {
    setHovered(undefined);
    setSelected(id); setMidOnly(false); setFilterOpen(false);
    setSnap(current => current === "full" ? current : "half");
  }
  function toggleFilters() {
    if (filterOpen) { setFilterOpen(false); setSnap(beforeFilters.current); }
    else { beforeFilters.current = snap; setFilterOpen(true); setSnap("full"); }
  }
  function changeSnap(value: SheetSnap) {
    if (value !== "full") setFilterOpen(false);
    setSnap(value);
  }
  function update(side: Side, values: Partial<Anchor>) {
    setAnchors(prev => ({ ...prev, [side]: { ...prev[side], ...values } }));
  }
  async function calculate() {
    if (controller.current) return;
    if (!locations.A || (hasB && !locations.B)) { setMessage(c.missingAnchor); return; }
    const jobs = new Map<string, RouteJob>();
    for (const { listing } of filtered) {
      for (const side of sides) {
        const next = job(listing, side);
        if (!next || routes[next.key]?.state === "ready") continue;
        const existing = jobs.get(next.key);
        if (existing) existing.targets.push(...next.targets);
        else jobs.set(next.key, next);
      }
    }
    const batch = Array.from(jobs.values()).slice(0, 30);
    if (!batch.length) { setMessage(old.noTargets); return; }
    const abort = new AbortController(); controller.current = abort;
    setRunning(true); setSaveFailed(false); setMessage(c.progress(0,batch.length));
    try {
      for (const [i, next] of batch.entries()) {
        if (abort.signal.aborted) break;
        let value: MapCommute;
        try {
          const reply: CalculateCommuteResult = await calculateMapCommute(next.origin, next.destination, next.anchor.mode, next.anchor.time, abort.signal);
          if (abort.signal.aborted) break;
          value = { state: "ready", durationMinutes: reply.durationMinutes, isMock: reply.isMock };
          try {
            batchListingNotifications(() => {
              for (const target of next.targets) upsertCommuteResult({ ...reply, ...target, mode: next.anchor.mode });
            });
          } catch { setSaveFailed(true); }
        } catch (e) {
          if (abort.signal.aborted) break;
          if (e instanceof RentMapRequestError && e.status === 429) { setMessage(old.rateLimited); break; }
          value = { state: "error", message: e instanceof Error ? e.message : old.failed };
        }
        setCalculated(prev => ({ ...prev, [next.key]: value })); setMessage(c.progress(i + 1, batch.length));
      }
    } finally { if (abort.signal.aborted) setMessage(c.stopped); controller.current = null; setRunning(false); }
  }
  function rangeKey(side: Side) {
    const at = locations[side];
    return [side, at?.longitude, at?.latitude, anchors[side].limit, anchors[side].mode].join("|");
  }
  async function toggleRange(side: Side) {
    const key = rangeKey(side), at = locations[side];
    if (!at) return;
    if (ranges[key]) { setRanges(prev => { const next = { ...prev }; delete next[key]; return next; }); return; }
    setRangeBusy(true);
    try { const range = await getTransitReferenceRange(at, anchors[side].limit); setRanges(prev => ({ ...prev, [key]: range })); }
    catch { setMessage(c.rangeError); }
    finally { setRangeBusy(false); }
  }
  function saveLocation(ref: MapLocationRef, name: string) {
    if (!picker) return;
    if ("listing" in picker) updateListingLocation(picker.listing.id, ref);
    else {
      let id = picker.existingId;
      if (id) updateWorkLocationPosition(id, ref);
      else id = addWorkLocation({ name, addressHint: ref.label, locationRef: ref }).id;
      update(picker.side, { id });
    }
    setPicker(undefined); setMessage(old.locationSaved);
  }
  function timeLabel(listing: Listing, side: Side) {
    const r = result(listing, side);
    return !listing.locationRef ? old.notLocated : r?.state === "error" ? r.message || old.failed : r?.durationMinutes === undefined
      ? hasB && result(listing, side === "A" ? "B" : "A")?.durationMinutes !== undefined ? c.pendingRoute : old.notCalculated
      : c.minutes(r.durationMinutes) + (r.isMock ? " · " + old.mock : "");
  }

  const statusLabel = (status: keyof typeof c.statuses) => status === "intersection" && !hasB ? c.singlePass : c.statuses[status];
  const points = visible.flatMap(({ listing, status }) => {
    const tag = tags.get(listing.id);
    return tag && listing.locationRef ? [{ id: listing.id, title: listing.title, location: listing.locationRef, status, tag }] : [];
  });
  const midpointPanel = corridor && <section className="hf-map-corridor">
    <h3>{c.corridor}</h3><strong>{c.distance(corridor.distanceKm)}</strong>
    <p>{[corridor.midpoint.longitude.toFixed(4), corridor.midpoint.latitude.toFixed(4)].join(", ")} · {c.explore(corridor.recommendedRadiusMeters)}</p>
    <small>{c.midpointNote}</small><PoiRadarPanel title={c.midpoint} center={corridor.midpoint} compact midpoint/>
  </section>;
  const detail = selected && <article className="hf-map-detail">
          <button type="button" onClick={() => choose("")}>{c.returnList}</button>
          <h2>{tags.has(selectedId) && <KeyTag small tag={tags.get(selectedId)!}/>} {selected.listing.title}</h2>
          <strong>{c.monthly} · {selected.cost === undefined ? c.missingRent : "¥" + selected.cost.toLocaleString()}</strong>
          <p>{selected.listing.district} {selected.listing.addressHint}</p>
          <p>{statusLabel(selected.status)}{selected.balanceGap !== undefined && " · " + c.balance(selected.balanceGap)}</p>
          {sides.filter(side => side === "A" || hasB).map(side => <p key={side}>{side} · {timeLabel(selected.listing,side)}
            {Boolean(side === "A" ? selected.excessA : selected.excessB) && " · " + c.excess((side === "A" ? selected.excessA : selected.excessB)!)}</p>)}
          <div className="hf-map-actions"><button type="button" onClick={() => setPicker({ listing: selected.listing })}>{old.confirmLocation}</button>
            <Link href={"/portfolio/" + encodeURIComponent(selectedId) + "#detail-commute"}>{old.detail}</Link></div>
          <PoiRadarPanel title={selected.listing.title} center={selected.listing.locationRef} compact/>
        </article>;
  const isBusy = running || rangeBusy;
  return <section className="hf-map-page">
    <div className="hf-map-heading"><div><h1>{c.title}</h1><p>{c.intro}</p></div></div>
    <div className="hf-map-layout">
      <RentMapCanvas city={city} state={{ points, anchorA: locations.A, anchorB: locations.B, midpoint: corridor?.midpoint,
        rangeA: ranges[rangeKey("A")], rangeB: ranges[rangeKey("B")], selectedId, hoveredId }} onHover={setHovered} interactive={!sheetHeight || snap !== "full"}
        bottomPadding={sheetHeight} onPoint={choose} onMidpoint={() => { choose(""); setMidOnly(true); }}/>
      {snap === "full" && <button type="button" className="hf-map-edge" aria-label={c.collapse} onClick={() => changeSnap("half")} />}
      <RentMapSheet snap={snap} onSnap={changeSnap} heightChange={setSheetHeight} summary={c.summary(summary, hasB)}
        filterOpen={filterOpen} toggleFilters={toggleFilters} contentKey={midOnly ? "midpoint" : "list"}>
        {filterOpen ? <div className="hf-map-filters">
          <h2>{c.configure}</h2>
          {sides.map(side => {
            const anchor = anchors[side], title = side === "A" ? c.anchorA : c.anchorB;
            return <fieldset key={side} disabled={isBusy}><legend>{title}</legend>
              <label>{old.selectWork}<select aria-label={title} value={anchor.id} onChange={e => update(side, { id: e.target.value })}>
                <option value="">{side === "B" ? c.optional : c.select}</option>
                {work.map(loc => <option key={loc.id} disabled={loc.id === anchors[side === "A" ? "B" : "A"].id} value={loc.id}>{loc.name}</option>)}
              </select></label>
              <div className="hf-map-actions">{anchor.id && <button type="button" onClick={() => setPicker({ side, existingId: anchor.id })}>{c.locateAnchor}</button>}
                <button type="button" onClick={() => setPicker({ side })}>{c.locateNew}</button></div>
              {anchor.id && !locations[side] && <p>{c.missingLocation}</p>}
              {(side === "A" || anchor.id) && <>
                <div className="hf-map-pair"><label>{old.limit}<select value={anchor.limit} onChange={e => update(side, { limit: Number(e.target.value) })}>
                  {resolveMapLimitOptions(defaults.limit).map(n => <option value={n} key={n}>{c.minutes(n)}</option>)}</select></label>
                  <label>{old.mode}<select value={anchor.mode} onChange={e => update(side, { mode: e.target.value as MapTravelMode })}>
                    <option value="transit">{old.transit}</option><option value="driving">{old.driving}</option></select></label></div>
                {anchor.mode === "transit" && <label>{old.time}<input type="time" value={anchor.time} onChange={e => {
                  if (e.target.value) update(side, { time: e.target.value });
                }}/></label>}
                <small>{anchor.mode === "transit" ? old.timeNote(anchor.time) : old.drivingTimeNote}</small>
                {anchor.mode === "transit" && locations[side] && <button type="button" aria-pressed={Boolean(ranges[rangeKey(side)])}
                  onClick={() => void toggleRange(side)}>{ranges[rangeKey(side)] ? c.hideRange : c.range}</button>}
              </>}
            </fieldset>;
          })}
          <fieldset><legend>{c.filters}</legend><label>{old.rentalType}<select value={rental} onChange={e => setRental(e.target.value)}>
            <option value="">{c.allTypes}</option><option value="entire">{old.entire}</option><option value="shared">{old.shared}</option></select></label>
            <label>{c.budget}<input type="number" min="0" value={budget} onChange={e => setBudget(e.target.value)}/></label>
            <label>{old.layout}<input value={layout} onChange={e => setLayout(e.target.value)}/></label></fieldset>
          <label className="hf-map-check"><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)}/>{c.only}</label>
          <small>{c.shareLocation}</small>
        </div> : selected && !visible.some(row => row.listing.id === selectedId) ? detail : midOnly && corridor ? <><button type="button" onClick={() => choose("")}>{c.returnList}</button>{midpointPanel}</> : <>
          <h2>{c.headline}</h2>
          <p>{c.anchorA} · {selectedWork("A")?.name || c.select}{hasB && " / " + c.anchorB + " · " + selectedWork("B")?.name}</p>
        </>}
        <div className="hf-map-run"><button type="button" className="hf-button hf-button-primary" disabled={isBusy}
          onClick={() => void calculate()}>{c.calculate}</button>{running && <button type="button" onClick={() => controller.current?.abort()}>{old.stop}</button>}
          <small>{c.batch}</small><span role="status">{message}</span>
          {saveFailed && <small role="alert">{c.saveRouteError}</small>}</div>
        {!midOnly && !filterOpen && <>
          <label className="hf-map-check"><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)}/>{c.only}</label>
          {(["intersection","single_only","outside","uncalculated"] as const).map(status => {
            const group = visible.filter(row => row.status === status);
            return group.length > 0 && <section key={status} className="hf-map-group" data-status={status}><h3>{statusLabel(status)} · {group.length}</h3>
              {group.map(({ listing, cost, balanceGap, excessA, excessB }) => <div key={listing.id}>
                <button type="button" ref={listing.id === selectedId ? activeRow : undefined}
                  data-hovered={listing.id === hoveredId} aria-expanded={listing.id === selectedId}
                  onMouseEnter={() => setHovered(listing.id)} onMouseLeave={() => setHovered(undefined)}
                  onFocus={() => setHovered(listing.id)} onBlur={() => setHovered(undefined)}
                  onClick={() => choose(listing.id)}>
                {tags.has(listing.id) && <KeyTag small tag={tags.get(listing.id)!}/>}
                <span><strong>{listing.title}</strong><small>{c.monthly} · {cost === undefined ? c.missingRent : "¥" + cost.toLocaleString()}</small>
                  <small>A · {timeLabel(listing,"A")}{!!excessA && " · " + c.excess(excessA)}</small>
                  {hasB && <small>B · {timeLabel(listing,"B")}{!!excessB && " · " + c.excess(excessB)}</small>}
                  {balanceGap !== undefined && <small>{c.balance(balanceGap)}</small>}</span>
              </button>
                {listing.id === selectedId && detail}
              </div>)}</section>;
          })}
          {!visible.length && <p>{c.empty} · <Link href="/portfolio/new">{c.add}</Link></p>}
          {midpointPanel}
        </>}
      </RentMapSheet>
    </div>
    <LocationMapPicker isOpen={!!picker} city={city} initialKeyword={picker && ("listing" in picker ? picker.listing.addressHint :
      picker.existingId ? selectedWork(picker.side)?.addressHint : "")} onClose={() => setPicker(undefined)}
      onSelect={selection => saveLocation(selection.locationRef, selection.name)}/>
  </section>;
}
