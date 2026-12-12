"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { batchCopy as copy, bundleCopy, describeClaimChange, zhCN } from "@/content/zh-cn";
import { calculateChinaNetCost } from "@/lib/algorithm/china-finance";
import { evaluateListingVeto } from "@/lib/algorithm/veto";
import { getUserPreferences } from "@/lib/local-store/user-preferences";
import { droppedBundleFiles, parseImportBundle, parseImportText, readImportFiles } from "@/lib/intake/import-bundle-parser";
import { mapTableRows } from "@/lib/intake/tabular-import-parser";
import {
  importBundleRows, previewBundle, PHOTO_SOFT_LIMIT,
  type ImportProgress, type ImportPreview, type MergeAction,
} from "@/lib/intake/bundle-merge";
import type { ImportBundleV1, ImportTable } from "@/types/import-bundle";
import { Icon } from "./ui/icon";
import { QuoteImpact } from "./quote-impact";

type Actions = Partial<Record<number, MergeAction>>;
type Source = { thumbs: (string | undefined)[]; tables: ImportTable[]; files: Map<string, File>; bundle?: ImportBundleV1 };
const amount = (value?: number) => value === undefined ? copy.unknown : "¥" + value.toLocaleString("zh-CN");

function PreviewRow({ row, index, thumbnail, change, preferences }: {
  row: ImportPreview[number]; index: number; thumbnail?: string; change: (action: MergeAction) => void;
  preferences: ReturnType<typeof getUserPreferences>;
}) {
  const { listing, input, match, action, spread } = row;
  const cost = calculateChinaNetCost(listing, preferences);
  const minutes = input.externalCommute?.[0]?.durationMinutes ?? listing.commuteMinutes;
  const veto = evaluateListingVeto(listing, preferences, { minutes });
  const selected = action !== "skip";
  return <li className="hf-batch-row" data-action={action} data-match={match?.kind}>
    <div className="flex items-center min-w-0 gap-2">
      <label className="hf-batch-check">
        <input type="checkbox" checked={selected} aria-label={copy.select + " " + listing.title}
          onChange={() => change(selected ? "skip" : match?.kind === "strong" ? "merge" : "new")} />
      </label>
      <div className="hf-batch-thumb" aria-hidden="true" style={thumbnail ? { backgroundImage: "url(" + thumbnail + ")" } : undefined}>
        {!thumbnail && String(index + 1).padStart(2, "0")}
      </div>
      <div className="min-w-0">
        <h3 className="font-semibold">{listing.title}</h3>
        <p className="text-sm hf-muted">{[listing.layout, listing.area && listing.area + "㎡", copy.photos(input.photos?.length ?? 0)].filter(Boolean).join(" · ")}</p>
        {match && <p className="text-sm font-medium text-[var(--brand)]">{match.target.tagNo ? copy.link + " #" + match.target.tagNo : copy.matchInside} · {match.target.title}</p>}
      </div>
    </div>
    <dl className="grid grid-cols-[0.75fr_1fr_1.25fr] items-end gap-1 text-sm tabular-nums">
      {([[copy.rent, listing.rent], [copy.cost, cost?.netOutOfPocketMonthly], [copy.cash, cost?.fullInitialCashflow]] as const).map(([key, value]) =>
        <div key={key}><dt className="hf-muted text-xs">{key}</dt><dd className="font-semibold mt-1">{amount(value)}</dd></div>)}
    </dl>
    <QuoteImpact row={row} preferences={preferences} />
    <select className="hf-field" aria-label={listing.title + " " + copy.action} value={action} onChange={e => change(e.target.value as MergeAction)}>
      {match && <option value="merge">{copy.actions.merge}</option>}
      <option value="new">{copy.actions.new}</option><option value="skip">{copy.actions.skip}</option>
    </select>
    {(veto.violated || match || row.change || spread) && <div className="hf-batch-alerts">
      {match?.kind === "suspected_duplicate" && <strong>{copy.suspect}</strong>}
      {match?.kind === "strong" && <span>{copy.match}</span>}
      {veto.violated && <strong>{copy.veto}</strong>}
      {row.change && describeClaimChange(row.change).map(message => <span key={message}>{message}</span>)}
      {spread && <span>{copy.spread(spread.spread)}</span>}
    </div>}
  </li>;
}

function Preview({ source, revise, reset, setBusy, busy }: {
  source: Source; revise: (source: Source) => void; reset: () => void;
  setBusy: (busy: boolean) => void; busy: boolean;
}) {
  const [actions, setActions] = useState<Actions>({});
  const [unlimited, setUnlimited] = useState(false);
  const [progress, setProgress] = useState<ImportProgress>();
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [preferences] = useState(() => getUserPreferences());
  const rows = useMemo(() => source.bundle && !done ? previewBundle(source.bundle, actions) : [],
    [source.bundle, actions, done]);
  const selected = rows.filter(r => r.action !== "skip");
  const photoCount = selected.reduce((n, row) => n + Math.min(row.input.photos?.length ?? 0, unlimited ? Infinity : PHOTO_SOFT_LIMIT), 0);
  function remap(table: number, column: number, value: string) {
    const tables = source.tables.map((t, i) => {
      if (i !== table) return t;
      const mapping = [...t.mapping];
      mapping[column] = value as ImportTable["mapping"][number];
      return { ...t, mapping };
    });
    setActions({}); setError("");
    try { revise({ ...source, tables, bundle: parseImportBundle(mapTableRows(tables)) }); }
    catch { revise({ ...source, tables, bundle: undefined }); setError(copy.mapHint); }
  }
  async function save() {
    setBusy(true); setError("");
    try {
      const result = await importBundleRows(rows, source.files, unlimited, setProgress);
      setProgress(result); setDone(true);
      window.scrollTo({ top: 0 });
    } catch { setError(copy.failed); setProgress(undefined); }
    finally { setBusy(false); }
  }
  if (progress && (busy || done)) return <section className="hf-panel space-y-4" role="status">
    <h2 className="text-xl font-semibold">{done ? copy.done : copy.progress(progress.completed, progress.total, progress.photos)}</h2>
    <progress className="w-full accent-[var(--brand)]" value={progress.completed} max={progress.total} />
    {done && <p>{copy.progress(progress.completed, progress.total, progress.photos)}</p>}
    {progress.warnings > 0 && <p>{copy.issues(progress.warnings)}</p>}
    {progress.limited > 0 && <p>{copy.limited(progress.limited)}</p>}
    {done && <div className="flex flex-wrap gap-2"><Link className="hf-button hf-button-primary" href="/portfolio">{copy.toList}<Icon name="arrow" /></Link>
      <button className="hf-button" onClick={reset}>{copy.more}</button></div>}
  </section>;
  return <section className="hf-batch-preview">
    <div className="flex justify-between items-center flex-wrap gap-2">
      <h2 className="text-xl font-semibold">{copy.review}</h2>
      <button className="hf-button" onClick={reset}>{copy.restart}</button>
    </div>
    <p className="hf-muted text-sm my-2">{copy.changeReason}</p>
    {source.tables.length > 0 && <details open={!source.bundle || undefined} className="mb-2">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">{copy.mapping}</summary>
      {source.tables.map((t, i) => <div key={i} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-4">
        {t.headers.map((name, col) => <label key={col} className="text-sm min-w-0">{name}
          <select className="hf-field mt-1" value={t.mapping[col]} onChange={event => remap(i, col, event.target.value)}>
            <option value="">{copy.ignore}</option>
            {Object.entries(bundleCopy.columns).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
        </label>)}
      </div>)}
    </details>}
    {!source.bundle && <p className="hf-error" role="alert">{error || copy.mapHint}</p>}
    {source.bundle && <>
      <label className="hf-batch-check text-sm"><input type="checkbox" checked={unlimited} onChange={e => setUnlimited(e.target.checked)} />{copy.unlimited}</label>
      <div className="hf-batch-bar">
        <strong aria-live="polite">{copy.selected(selected.length, rows.length, photoCount)}</strong>
        <button type="button" onClick={() => setActions(selected.length ? Object.fromEntries(rows.map((_, i) => [i, "skip"])) : {})}>{selected.length ? copy.none : copy.all}</button>
        <button className="hf-button hf-button-primary" onClick={save} disabled={!selected.length || busy}>{copy.confirm(selected.length)}</button>
      </div>
      {error && <p role="alert" className="hf-error">{error}</p>}
      <ol>{rows.map((row, i) => <PreviewRow row={row} index={i} key={i} preferences={preferences}
        thumbnail={source.thumbs[i]} change={action => setActions({ ...actions, [i]: action })} />)}</ol>
    </>}
  </section>;
}

export function BatchImportWorkbench({ children, startBatch }: { children: ReactNode; startBatch: boolean }) {
  const [batch, setBatch] = useState(startBatch);
  const [source, setSource] = useState<Source>();
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const thumbs = useRef<string[]>([]);
  useEffect(() => {
    const urls = thumbs.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);
  function reset() {
    thumbs.current.splice(0).forEach(url => URL.revokeObjectURL(url));
    setSource(undefined);
    setError("");
  }
  async function read(input?: Promise<File[]> | File[]) {
    setBusy(true); setError("");
    try {
      const parsed = input ? await readImportFiles(await input) : { ...parseImportText(text), files: new Map<string, File>() };
      const images = parsed.bundle?.listings.map(row => {
        const file = parsed.files.get(row.photos?.[0]?.path ?? "");
        if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) return;
        const url = URL.createObjectURL(file);
        thumbs.current.push(url);
        return url;
      }) ?? [];
      setSource({ ...parsed, thumbs: images });
      window.scrollTo({ top: 0 });
    } catch (e) { setError(e instanceof Error ? e.message : bundleCopy.invalid); }
    finally { setBusy(false); }
  }
  async function copyFormat() {
    try { await navigator.clipboard.writeText(bundleCopy.format); setCopied(true); }
    catch { setFallback(true); }
  }
  return <div className="hf-batch">
    <Link href="/portfolio" className="inline-flex items-center min-h-11 text-sm hf-muted">← {copy.back}</Link>
    <header className="flex flex-wrap items-center justify-between gap-4 mt-2 mb-6">
      <h1 className="hf-title">{batch ? copy.title : zhCN.addListingPage.title}</h1>
      <div className="kt-segments" role="group" aria-label={copy.title}>
        <button type="button" aria-pressed={!batch} disabled={busy} onClick={() => setBatch(false)}>{copy.single}</button>
        <button type="button" aria-pressed={batch} disabled={busy} onClick={() => setBatch(true)}>{copy.tab}</button>
      </div>
    </header>
    <div hidden={batch}>
      <p className="mb-5 hf-muted">{zhCN.addListingPage.description}</p>
      {children}
    </div>
    <div hidden={!batch}>
      {source ? <Preview source={source} revise={setSource} reset={reset} busy={busy} setBusy={setBusy} /> :
        <div className="hf-panel hf-batch-input" onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false); }}
          onDrop={e => { e.preventDefault(); setDrag(false); if (!busy) void read(droppedBundleFiles(e.dataTransfer)); }}>
          <div className="sm:col-span-2">
            <h2 className="text-xl font-semibold">{copy.start}</h2>
            <p className="hf-muted mt-2 leading-6 text-sm">{copy.intro}</p>
          </div>
          <div className="flex flex-col gap-3 min-w-0">
            <label htmlFor="batch-paste" className="font-semibold">{copy.paste}</label>
            <textarea id="batch-paste" className="hf-field grow resize-y" rows={6} value={text} placeholder={copy.hint}
              onChange={event => setText(event.target.value)} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="hf-batch-copy" onClick={copyFormat}><Icon name={copied ? "check" : "paste"} />
                {copied ? copy.copied : copy.copy}</button>
              <button type="button" className="hf-button hf-button-primary" disabled={busy || !text.trim()} onClick={() => read()}>{copy.preview}<Icon name="arrow" /></button>
            </div>
            {fallback && <label>{copy.copyFallback}<textarea readOnly className="hf-field" onFocus={e => e.target.select()} value={bundleCopy.format} /></label>}
          </div>
          <div className="hf-batch-drop" data-drag={drag}>
            <Icon name="portfolio" width={38} height={38} strokeWidth={1.4} />
            <h3 className="font-semibold">{copy.drop}</h3>
            <p className="hf-muted text-sm leading-6">{copy.guide}</p>
            <div className="flex justify-center gap-2 flex-wrap">
              {([false, true] as const).map(folder => <label key={String(folder)} className="hf-button hf-vault-upload">
                {folder ? copy.folder : copy.file}
                <input type="file" disabled={busy} id={folder ? "batch-folder" : "batch-file"}
                  {...(folder ? { webkitdirectory: "", multiple: true } : { accept: ".zip,.json,.md,.csv,.txt,.tsv" })}
                  onChange={e => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    if (files.length) void read(files);
                  }} />
              </label>)}
            </div>
          </div>
          <div className="sm:col-span-2 text-sm flex items-center gap-2 hf-muted" role="status">
            <Icon name="contract" />{busy ? copy.reading : copy.privacy}
          </div>
          {error && <p className="sm:col-span-2 hf-error" role="alert">{error}</p>}
        </div>}
    </div>
  </div>;
}
