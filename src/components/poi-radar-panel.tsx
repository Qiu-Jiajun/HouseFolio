"use client";
import { useEffect, useRef, useState } from "react";
import { radarCopy as c } from "@/content/zh-cn";
import { fetchPoiRadar, RentMapRequestError } from "@/lib/rent-map/client";
import type { LbsCoordinate, PoiRadarResponse } from "@/lib/lbs/provider";

type Props = { center?: LbsCoordinate; title: string; defaultRadius?: 500 | 1000; compact?: boolean; midpoint?: boolean };
export function PoiRadarPanel(props: Props) {
  return <Radar key={[props.center?.longitude, props.center?.latitude, props.defaultRadius].join(",")} {...props}/>;
}

function Radar({ center, title, compact, defaultRadius = 500, midpoint }: Props) {
  const [radius, setRadius] = useState(defaultRadius);
  const [data, setData] = useState<PoiRadarResponse>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function scan(next: 500 | 1000) {
    if (!center) return;
    active.current?.abort();
    const controller = new AbortController(); active.current = controller;
    setBusy(true); setError(""); setData(undefined);
    try {
      const result = await fetchPoiRadar(center, next, controller.signal);
      if (!controller.signal.aborted) setData(result);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof RentMapRequestError ? cause.message : c.error);
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <section className={"hf-poi-radar" + (compact ? " compact" : "")} aria-label={title + " · " + c.title}>
    <h3>{c.title}</h3><p>{title}</p>
    {!center ? <p>{c.locate}</p> : <>
      <div className="hf-poi-controls">
        <div role="group" aria-label={c.radius}>{([500, 1000] as const).map(value =>
          <button key={value} type="button" aria-pressed={radius === value} onClick={() => {
            if (value === radius) return;
            setRadius(value); if (data || busy || error) void scan(value);
          }}>{value}m</button>)}</div>
        <button type="button" className="hf-button" disabled={busy} onClick={() => void scan(radius)}>
          {busy ? c.pending : midpoint && radius === 500 ? c.scanMidpoint : c.scan}</button>
      </div>
      <div role="status">{error || (data && (data.isMock ? c.mock : c.source))}</div>
      {data && (["nuisances", "amenities"] as const).map(group => <section key={group}>
        <h4>{c[group]}</h4><ul>{data[group].map(row => {
          const d = row.nearestMeters;
          const alert = group === "nuisances" && d !== undefined ? d < 300 ? "near" : d < 500 ? "caution" : undefined : undefined;
          return <li key={row.category} data-warning={alert}>
            <strong>{c.categories[row.category]}</strong>
            <span>{alert && <b>{c[alert]} · </b>}{row.count ? [c.count(row.count), d === undefined ? "" : c.nearest(d), row.nearestName].filter(Boolean).join(" · ") : c.noHits(data.radiusMeters)}</span>
          </li>;
        })}</ul></section>)}
      <small>{c.boundary} {data && c.coverage}</small>
    </>}
  </section>;
}
