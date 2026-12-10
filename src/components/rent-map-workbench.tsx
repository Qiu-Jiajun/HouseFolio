"use client";

import { DEFAULT_COMMUTE_DEPARTURE_TIME } from "@/lib/lbs/commute-schedule";
import { getDefaultCommuteDepartureTime } from "@/lib/local-store/user-preferences";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getCityConfig } from "@/lib/lbs/city-config";
import { useSelectedCityCode } from "./use-selected-city";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { LocationMapPicker } from "@/components/location-map-picker";
import { rentMapCopy as c } from "@/content/zh-cn";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { getRentPoints, parseRentSamples, appendRentSamples, collectRentPoint, downloadSampleFormat } from "@/lib/rent-map/data";
import { createRentGrid, median, RENT_COLORS } from "@/lib/rent-map/statistics";
import { calculateMapCommute, RentMapRequestError } from "@/lib/rent-map/client";
import { getTransitReferenceRange } from "@/lib/rent-map/map-view";
import { loadWorkLocations, addWorkLocation, updateWorkLocationPosition } from "@/lib/local-store/work-locations";
import { updateListingLocation } from "@/lib/local-store/listings";
import { isMapLocationRef, type MapLocationRef } from "@/types/map-location";
import type { WorkLocation } from "@/types/work-location";
import type { AmapPolygonPath } from "@/lib/lbs/amap-js-api-loader";
import type { MapCommute, MapTravelMode, RentPoint, RentSample, RentalType } from "@/types/rent-map";

const RentMapCanvas = dynamic(() => import("./rent-map-canvas").then((module) => module.RentMapCanvas), { ssr: false });
const EMPTY_RANGE: AmapPolygonPath[] = [];
function routeKey(point: RentPoint, work: MapLocationRef | undefined, mode: MapTravelMode, time: string) {
  const location = point.locationRef;
  return [location?.longitude, location?.latitude, work?.longitude, work?.latitude, mode, mode === "transit" ? time : ""].join("|");
}
export function RentMapWorkbench() {
  const city = useSelectedCityCode();
  return <CityRentMap key={city} city={city} />;
}

function CityRentMap({ city }: { city: string }) {
  const [points, setPoints] = useState<RentPoint[]>([]);
  const [locations, setLocations] = useState<WorkLocation[]>([]);
  const [work, setWork] = useState<MapLocationRef>();
  const [workId, setWorkId] = useState("");
  const [workName, setWorkName] = useState("");
  const [mode, setMode] = useState<MapTravelMode>("transit");
  const [limit, setLimit] = useState(60);
  const [time, setTime] = useState<string>(DEFAULT_COMMUTE_DEPARTURE_TIME);
  const lastDefaultTime = useRef<string | undefined>(undefined);
  const [rentalType, setRentalType] = useState<RentalType | "all">("all");
  const [budget, setBudget] = useState("");
  const [layout, setLayout] = useState("");
  const [age, setAge] = useState(0);
  const [now, setNow] = useState(0);
  const [source, setSource] = useState("all");
  const [gridView, setGridView] = useState(true);
  const [onlyReachable, setOnlyReachable] = useState(false);
  const [cache, setCache] = useState<Record<string, MapCommute>>({});
  const cacheRef = useRef<Record<string, MapCommute>>({});
  const controller = useRef<AbortController | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rangeBusy, setRangeBusy] = useState(false);
  const [range, setRange] = useState<AmapPolygonPath[]>(EMPTY_RANGE);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<RentSample[] | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [cellIds, setCellIds] = useState<string[] | null>(null);
  const [collectArea, setCollectArea] = useState("");
  const [picker, setPicker] = useState<{ kind: "work" | "point"; id: string; keyword: string } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  function syncDefaultTime() {
    const value = getDefaultCommuteDepartureTime();
    if (!controller.current && value !== lastDefaultTime.current) {
      lastDefaultTime.current = value;
      setTime(value);
    }
  }

  const [tags, setTags] = useState<ReturnType<typeof getListingTagMap>>(new Map());
  function refresh() { setTags(getListingTagMap()); setPoints(getRentPoints()); setLocations(loadWorkLocations()); setNow(Date.now()); }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      refresh();
      syncDefaultTime();
      setFiltersOpen(window.innerWidth > 800);
      const initial = loadWorkLocations().find((location) => isMapLocationRef(location.locationRef));
      if (initial) { setWork(initial.locationRef); setWorkId(initial.id); setWorkName(initial.name); }
    }, 0);
    const unsubscribe = subscribeToListingChanges(syncDefaultTime);
    return () => { window.clearTimeout(timer); unsubscribe(); controller.current?.abort(); };
  }, []);
  const basePoints = useMemo(() => points.filter((point) =>
    (rentalType === "all" || point.rentalType === rentalType) &&
    (!budget || point.rent <= Number(budget)) && (!layout || point.layout.includes(layout)) &&
    (!age || now - Date.parse(point.observedAt) <= age * 86400000) &&
    (source === "all" || (source === "personal" ? Boolean(point.listingId) : !point.listingId))),
  [points, rentalType, budget, layout, age, source, now]);
  const visiblePoints = useMemo(() => basePoints.filter((point) => {
    if (!onlyReachable) return true;
    const result = cache[routeKey(point, work, mode, time)];
    return result?.state === "ready" && !result.isMock && result.durationMinutes! <= limit;
  }), [basePoints, cache, work, mode, time, limit, onlyReachable]);
  const grids = useMemo(() => gridView && (rentalType === "entire" || rentalType === "shared") ? createRentGrid(visiblePoints, getCityConfig(city).gridRefLatitude) : [], [city, gridView, rentalType, visiblePoints]);
  const results = cellIds ? visiblePoints.filter((point) => cellIds.includes(point.id)) : visiblePoints;
  const selected = points.find((point) => point.id === selectedId);
  const locatedCount = basePoints.filter((point) => point.locationRef).length;
  const computedCount = basePoints.filter((point) => cache[routeKey(point, work, mode, time)]?.state === "ready").length;
  const disabled = running || rangeBusy;

  function selectPoint(point: RentPoint) { setSelectedId(point.id); setCollectArea(point.area?.toString() ?? ""); }
  function clearRange() { setRange(EMPTY_RANGE); setCellIds(null); }
  async function calculate() {
    if (!work) { setMessage(c.noWork); return; }
    const targets = [...new Map(basePoints.filter((point) => point.locationRef &&
      cacheRef.current[routeKey(point, work, mode, time)]?.state !== "ready")
      .map((point) => [routeKey(point, work, mode, time), point])).values()].slice(0, 30);
    if (!targets.length) { setMessage(c.noTargets); return; }
    const abort = new AbortController(); controller.current = abort;
    setRunning(true); setProgress(0); setMessage("");
    try {
      for (const [index, point] of targets.entries()) {
        if (abort.signal.aborted) break;
        const key = routeKey(point, work, mode, time);
        try {
          const result = await calculateMapCommute(point.locationRef!, work, mode, time, abort.signal);
          cacheRef.current = { ...cacheRef.current, [key]: { state: "ready",
            durationMinutes: result.durationMinutes, isMock: result.isMock } };
        } catch (error) {
          if (abort.signal.aborted) break;
          if (error instanceof RentMapRequestError && error.status === 429) {
            setMessage(c.rateLimited);
            break;
          }
          cacheRef.current = { ...cacheRef.current, [key]: { state: "error",
            message: error instanceof Error ? error.message : c.failed } };
        }
        setCache(cacheRef.current); setProgress(index + 1);
        if (index < targets.length - 1) await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
    } finally { setRunning(false); controller.current = null; syncDefaultTime(); }
  }
  async function showRange() {
    if (!work) { setMessage(c.noWork); return; }
    setRangeBusy(true); setMessage("");
    try { setRange(await getTransitReferenceRange(work, limit)); }
    catch (error) { setMessage(error instanceof Error ? error.message : c.rangeUnavailable); }
    finally { setRangeBusy(false); }
  }
  async function importFile(file?: File) {
    if (!file) return;
    setPreview(null);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("文件需小于5MB。");
      setPreview(parseRentSamples(await file.text())); setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "文件读取失败。"); }
    if (inputRef.current) inputRef.current.value = "";
  }
  function confirmPosition(location: MapLocationRef, name: string) {
    if (!picker) return;
    if (picker.kind === "work") {
      const saved = picker.id ? locations.find((item) => item.id === picker.id) : undefined;
      if (saved) { updateWorkLocationPosition(saved.id, location); setWorkId(saved.id); setWorkName(saved.name); }
      else { const added = addWorkLocation({ name: name, addressHint: location.label, locationRef: location }); setWorkId(added.id); setWorkName(added.name); }
      setWork(location); clearRange();
    } else {
      const point = points.find((item) => item.id === picker.id);
      if (point?.listingId) updateListingLocation(point.listingId, location);
      else if (point) appendRentSamples([{ ...point, locationRef: location } as RentSample]);
    }
    refresh(); setMessage(c.locationSaved); setPicker(null);
  }

  return <section className="hf-rent-workbench">
    <header className="hf-rent-heading"><h1>{c.title}</h1><p>{c.description}</p></header>
    <div className="hf-rent-layout">
      <details className="hf-rent-filter-panel" open={filtersOpen} onToggle={(event) => setFiltersOpen(event.currentTarget.open)}>
      <summary>{c.filters} · {mode === "transit" ? c.transit : c.driving} · {limit}分钟</summary>
      <aside className="hf-rent-controls">
        <div className="hf-rent-control-section">
          <h2>{c.work}</h2>
          <select aria-label={c.selectWork} value={workId} disabled={disabled} onChange={(event) => {
            const found = locations.find((item) => item.id === event.target.value);
            setWorkId(found?.id ?? ""); setWorkName(found?.name ?? ""); clearRange();
            setWork(isMapLocationRef(found?.locationRef) ? found.locationRef : undefined);
            if (found && !found.locationRef) setPicker({ kind: "work", id: found.id, keyword: found.addressHint });
          }}><option value="">{c.selectWork}</option>{locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <button type="button" disabled={disabled} onClick={() => setPicker({ kind: "work", id: workId, keyword: workName })}>{c.chooseWork}</button>
          {work && <p className="hf-rent-confirmed">{work.label}</p>}
          <p className="hf-rent-help">{c.saveWork}</p>
        </div>
        <div className="hf-rent-control-section hf-rent-control-fields">
          <label>{c.mode}<select aria-label={c.mode} value={mode} disabled={disabled} onChange={(event) => { setMode(event.target.value as MapTravelMode); clearRange(); }}>
            <option value="transit">{c.transit}</option><option value="driving">{c.driving}</option></select></label>
          <label>{c.limit}<select aria-label={c.limit} value={limit} disabled={rangeBusy} onChange={(event) => { setLimit(Number(event.target.value)); clearRange(); }}>
            {[60, 90, 120].map((value) => <option key={value} value={value}>{value}分钟</option>)}</select></label>
          {mode === "transit" && <label>{c.time}<input aria-label={c.time} type="time" value={time} disabled={disabled} onChange={(event) => setTime(event.target.value || getDefaultCommuteDepartureTime())} /><span className="hf-rent-help">{c.timeNote(time)}</span></label>}
          {mode === "driving" && <p className="hf-rent-help">{c.drivingTimeNote}</p>}
          <label>{c.rentalType}<select aria-label={c.rentalType} value={rentalType} onChange={(event) => { setRentalType(event.target.value as RentalType | "all"); setCellIds(null); }}>
            <option value="all">{c.all}</option><option value="entire">{c.entire}</option><option value="shared">{c.shared}</option><option value="unknown">{c.unknown}</option></select></label>
          <div className="hf-rent-two-fields"><label>{c.budget}<input aria-label={c.budget} type="number" min="0" placeholder="不限" value={budget} onChange={(event) => { setBudget(event.target.value); setCellIds(null); }} /></label>
          <label>{c.layout}<input aria-label={c.layout} placeholder="如：2室" value={layout} onChange={(event) => { setLayout(event.target.value); setCellIds(null); }} /></label></div>
          <label>{c.source}<select aria-label={c.source} value={source} onChange={(event) => { setSource(event.target.value); setCellIds(null); }}>
            <option value="all">{c.allSources}</option><option value="personal">{c.personal}</option><option value="imported">{c.imported}</option></select></label>
          <label>{c.age}<select aria-label={c.age} value={age} onChange={(event) => { setAge(Number(event.target.value)); setCellIds(null); }}>
            <option value={0}>{c.allDates}</option><option value={7}>近7天</option><option value={30}>近30天</option></select></label>
          <label className="hf-rent-check"><input type="checkbox" disabled={rentalType === "all" || rentalType === "unknown"} checked={gridView && rentalType !== "all" && rentalType !== "unknown"} onChange={(event) => { setGridView(event.target.checked); setCellIds(null); }} />{c.grid}</label>
          <p className="hf-rent-help">{c.gridNote}</p>
        </div>
        <div className="hf-rent-control-section">
          <button className="hf-rent-primary" type="button" disabled={disabled} onClick={calculate}>{c.calculate}</button>
          {running && <button type="button" onClick={() => controller.current?.abort()}>{c.stop}</button>}
          <p role="status" className="hf-rent-help">{running ? c.calculating + " " + progress : computedCount + "/" + locatedCount + " 个地点已计算"} · {mode === "transit" ? c.transit : c.driving}</p>
          <p className="hf-rent-help">{c.calculationNote}</p>
          <label className="hf-rent-check"><input type="checkbox" checked={onlyReachable} onChange={(event) => { setOnlyReachable(event.target.checked); setCellIds(null); }} />{c.onlyReachable}</label>
          <button type="button" disabled={disabled || !work || mode !== "transit" || limit > 60} onClick={showRange}>{rangeBusy ? c.calculating : c.range}</button>
          {range.length > 0 && <><p className="hf-rent-help">{c.rangeNote}</p><button type="button" onClick={clearRange}>{c.clearRange}</button></>}
          {(mode === "driving" || limit > 60) && <p className="hf-rent-help">{c.rangeUnavailable}</p>}
        </div>
        <details className="hf-rent-control-section"><summary>{c.importTitle}</summary>
          <p className="hf-rent-help">{c.importedNote}</p>
          <input ref={inputRef} type="file" accept=".json,application/json" aria-label={c.importTitle} onChange={(event) => importFile(event.target.files?.[0])} />
          <button type="button" onClick={() => downloadSampleFormat(city)}>{c.example}</button>
          {preview && <div className="hf-rent-import-preview"><p>{c.preview}：{preview.length}条 · ¥{Math.round(median(preview.map((sample) => sample.rent))).toLocaleString()}{c.monthly}</p>
            <p>{preview.slice(0, 3).map((sample) => sample.title).join("、")}</p>
            {preview.some((sample) => sample.isDemo) && <strong>{c.demo}</strong>}
            <button type="button" onClick={() => { appendRentSamples(preview); setPreview(null); refresh(); setMessage("样本已追加或更新。"); }}>{c.importConfirm}</button>
            <button type="button" onClick={() => setPreview(null)}>{c.cancel}</button></div>}
        </details>
        {message && <p role="status" className="hf-rent-feedback">{message}</p>}
      </aside></details>
      <div className="hf-rent-main">
        <RentMapCanvas city={city} state={{ points: visiblePoints.flatMap(point => {
          const tag = point.listingId && tags.get(point.listingId);
          return tag && point.locationRef ? [{ id: point.id, title: point.title, location: point.locationRef, tag, status: "uncalculated" as const }] : [];
        }), anchorA: work, rangeA: range, selectedId }} onPoint={id => { const point = points.find(item => item.id === id); if (point) selectPoint(point); }} />
        <div className="hf-rent-legend"><span>{c.low}</span>{RENT_COLORS.map((color) => <i key={color} style={{ background: color }} />)}<span>{c.high}</span><span>· {visiblePoints.length} 个房源 · {grids.length} 个网格</span></div>
        <div className="hf-rent-results-heading"><h2>{cellIds ? "当前网格房源" : "当前筛选结果"}</h2>{cellIds && <button type="button" onClick={() => setCellIds(null)}>{c.resetCell}</button>}<span>{results.length}套</span></div>
        {selected && <article className="hf-rent-detail">
          <div><h3>{selected.title}</h3><strong>¥{selected.rent.toLocaleString()} {c.monthly}</strong></div>
          <p>{selected.district} {selected.addressHint} · {selected.layout} · {selected.rentalType === "entire" ? c.entire : selected.rentalType === "shared" ? c.shared : c.unknown}</p>
          <p>{selected.listingId ? c.entered : c.observed}：{new Date(selected.observedAt).toLocaleDateString("zh-CN")}{selected.isDemo && " · " + c.demo}</p>
          <div className="hf-rent-detail-actions">{!selected.locationRef && <button type="button" onClick={() => setPicker({ kind: "point", id: selected.id, keyword: selected.addressHint })}>{c.confirmLocation}</button>}
            {selected.sourceUrl && <a href={selected.sourceUrl} target="_blank" rel="noopener noreferrer">{c.sourceLink}</a>}
            {selected.listingId ? <Link href={"/portfolio/" + selected.listingId}>{c.detail}</Link> : <>
              {!selected.area && <label>{c.area}<input type="number" min="1" value={collectArea} onChange={(event) => setCollectArea(event.target.value)} /></label>}
              <button type="button" onClick={() => { try { const id = collectRentPoint(selected, Number(collectArea)); refresh(); setSelectedId("listing:" + id); setMessage(c.collected); } catch (error) { setMessage(error instanceof Error ? error.message : c.failed); } }}>{c.collect}</button>
            </>}</div>
        </article>}
        {!results.length && <div className="hf-rent-empty"><h3>{c.empty}</h3><p>{c.emptyBody}</p><Link href="/portfolio/new">添加候选房源</Link></div>}
        <div className="hf-rent-result-list">{results.map((point) => {
          const result = cache[routeKey(point, work, mode, time)];
          return <button type="button" key={point.id} className="hf-rent-result-row" aria-pressed={selectedId === point.id} onClick={() => selectPoint(point)}>
            <span><strong>{point.title}</strong><small>{point.district} · {point.layout || c.unknown}{point.isDemo ? " · " + c.demo : ""}</small></span>
            <span><strong>¥{point.rent.toLocaleString()}</strong><small>{!point.locationRef ? c.notLocated : !result ? c.notCalculated : result.state === "error" ? c.failed : result.isMock ? c.mock : result.durationMinutes + "分钟"}</small></span>
          </button>;
        })}</div>
        {basePoints.some((point) => !point.locationRef) && <p className="hf-rent-help">{c.unlocatedNote}</p>}
      </div>
    </div>
    <LocationMapPicker isOpen={Boolean(picker)} initialKeyword={picker?.keyword} onClose={() => setPicker(null)} onSelect={(selection) => confirmPosition(selection.locationRef, selection.name)} />
  </section>;
}
