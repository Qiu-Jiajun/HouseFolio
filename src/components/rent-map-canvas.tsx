"use client";

import { useEffect, useRef, useState } from "react";
import { createRentMapView, type RentMapRenderState, type RentMapView } from "@/lib/rent-map/map-view";
import { MAP_MARKER_ZINDEX as layers } from "@/lib/rent-map/commute-hydration";
import type { LbsCoordinate } from "@/lib/lbs/provider";
import { mapPivotCopy as c, rentMapCopy } from "@/content/zh-cn";

type Props = { city: string; state: RentMapRenderState; onPoint: (id: string) => void; onMidpoint?: () => void;
  interactive?: boolean; bottomPadding?: number };
type Node = { key: string; at: LbsCoordinate; layer: number; label: string; title: string; style: string; color?: number; act?: () => void };

function Diagram({ state, onPoint, onMidpoint, width, height, focus }: Pick<Props, "state" | "onPoint" | "onMidpoint"> &
  { width: number; height: number; focus?: LbsCoordinate }) {
  const nodes: Node[] = [];
  if (state.anchorA) nodes.push({ key: "work-a", at: state.anchorA, layer: layers.anchor, label: "A", title: c.anchorA, style: "anchor-a" });
  if (state.anchorB) nodes.push({ key: "work-b", at: state.anchorB, layer: layers.anchor, label: "B", title: c.anchorB, style: "anchor-b" });
  if (state.midpoint) nodes.push({ key: "midpoint", at: state.midpoint, layer: layers.midpoint, label: c.midpoint, title: c.midpoint, style: "midpoint", act: onMidpoint });
  for (const point of state.points) nodes.push({ key: "listing-" + point.id, at: point.location, label: "#" + point.tag.label,
    layer: point.id === state.selectedId ? layers.selected : point.status === "intersection" ? layers.intersection : layers.listing,
    title: point.title + " · " + c.statuses[point.status], color: point.tag.color, act: () => onPoint(point.id),
    style: point.status + (point.id === state.selectedId ? " selected" : "") });
  if (!nodes.length) return <p className="hf-map-empty">{c.emptyMap}</p>;

  const latitudes = nodes.map(n => n.at.latitude), longitudes = nodes.map(n => n.at.longitude);
  const south = Math.min(...latitudes), north = Math.max(...latitudes), west = Math.min(...longitudes), east = Math.max(...longitudes);
  const cos = Math.max(0.01, Math.cos((south + north) / 2 * Math.PI / 180));
  const scale = Math.min((width - 102) / Math.max((east - west) * cos, 0.006), (height - 140) / Math.max(north - south, 0.006));
  const project = (coord: LbsCoordinate) => ({
    x: width / 2 + (coord.longitude - (focus?.longitude ?? (east + west) / 2)) * cos * scale,
    y: height / 2 - (coord.latitude - (focus?.latitude ?? (north + south) / 2)) * scale,
  });
  const placed: { x: number; y: number }[] = [];
  const offsets = [[0,0],[0,-48],[0,48],[-62,0],[62,0],[-62,-48],[62,48],[62,-48],[-62,48]];
  // Reserve uncluttered positions for anchors first, then paint them on top.
  const positioned = nodes.sort((a, b) => b.layer - a.layer).map(node => {
    const at = project(node.at);
    const positions = offsets.map(([dx,dy]) => ({ x: at.x + dx, y: at.y + dy }));
    const p = positions.find(q => q.x >= 32 && q.x <= width - 32 && q.y >= 32 && q.y <= height - 32 &&
      placed.every(prev => Math.abs(q.x - prev.x) >= 60 || Math.abs(q.y - prev.y) >= 46)) ?? at;
    placed.push(p);
    return { node, at, p };
  });
  const a = state.anchorA && project(state.anchorA), b = state.anchorB && project(state.anchorB);
  return <svg width="100%" height={height} role="group" aria-label={c.schematic} className="hf-map-diagram">
    {a && b && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#667b70" strokeWidth="2" strokeDasharray="5 5"/>}
    {positioned.reverse().map(({ node, at, p }) => {
      return <g key={node.key}><title>{node.title}</title>
        <line x1={at.x} y1={at.y} x2={p.x} y2={p.y} stroke="currentColor"/><circle cx={at.x} cy={at.y} r="3" fill="currentColor"/>
        <foreignObject x={p.x - 31} y={p.y - 22} width="62" height="44">
          {node.act ? <button type="button" className={"hf-map-pin " + node.style} aria-label={node.label + " · " + node.title}
            onClick={node.act} style={node.color ? { backgroundColor: "var(--tag-" + node.color + ")" } : undefined}>{node.label}</button> :
            <span className={"hf-map-pin " + node.style}>{node.label}</span>}
        </foreignObject></g>;
    })}
    <path d={`M16 ${height - 22}v5h60v-5`} fill="none" stroke="currentColor"/>
    <text x="16" y={height - 25} fontSize="11">{Math.round(60 / scale * 111320)} m</text>
  </svg>;
}

export function RentMapCanvas({ city, state, onPoint, onMidpoint, interactive = true, bottomPadding = 0 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const view = useRef<RentMapView | null>(null);
  const handlers = useRef({ onPoint, onMidpoint });
  useEffect(() => { handlers.current = { onPoint, onMidpoint }; }, [onPoint, onMidpoint]);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState({ width: 390, height: 440 });
  const [focus, setFocus] = useState<LbsCoordinate>();
  const hasKey = Boolean(process.env.NEXT_PUBLIC_AMAP_JS_API_KEY?.trim());

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!hasKey) return;
    let active = true;
    createRentMapView(surface.current!, id => handlers.current.onPoint(id), () => handlers.current.onMidpoint?.(), city).then(map => {
      if (!active) { map.destroy(); return; }
      view.current = map; setReady(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; view.current?.destroy(); view.current = null; };
  }, [attempt, city, hasKey]);
  useEffect(() => { if (ready) view.current?.render(state); }, [ready, state]);
  useEffect(() => { view.current?.setInteractive(interactive); }, [ready, interactive]);
  const boundsKey = [...state.points.map(p => p.location), state.anchorA, state.anchorB].map(p => p && [p.longitude, p.latitude].join(",")).join(";");
  useEffect(() => {
    if (ready && interactive) view.current?.fitAll(bottomPadding);
  }, [ready, interactive, bottomPadding, boundsKey, state.rangeA, state.rangeB]);

  const selectedPin = state.points.find(p => p.id === state.selectedId);
  const latitude = selectedPin?.location.latitude, longitude = selectedPin?.location.longitude;
  useEffect(() => {
    if (ready && latitude !== undefined && longitude !== undefined) view.current?.focusLocation({ latitude, longitude });
  }, [ready, latitude, longitude]);

  return <div ref={host} className="hf-rent-map-canvas hf-spatial-map" inert={!interactive}>
    <div ref={surface} className="hf-rent-map-surface" aria-label={c.title} style={{ position: "absolute", inset: 0, visibility: ready ? "visible" : "hidden" }}/>
    {!ready && <Diagram state={state} width={Math.max(180, size.width)} height={Math.max(190, size.height - bottomPadding)}
      focus={focus} onPoint={id => { setFocus(state.points.find(p => p.id === id)?.location); onPoint(id); }} onMidpoint={onMidpoint}/>}
    <div className="hf-map-tools">
      {failed && <button type="button" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>{rentMapCopy.mapRetry}</button>}
      {(state.points.length > 0 || state.anchorA || state.anchorB || state.midpoint) &&
        <button type="button" onClick={() => { setFocus(undefined); view.current?.fitAll(bottomPadding); }}>{c.all}</button>}
    </div>
    {!ready && <div className="hf-map-footnote" style={{ bottom: bottomPadding + 5 }}>{!hasKey ? c.noKey : failed ? c.failedMap : rentMapCopy.mapLoading}</div>}
  </div>;
}
