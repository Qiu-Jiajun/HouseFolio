"use client";

import { useEffect, useRef, useState } from "react";
import { createRentMapView, type RentMapRenderState, type RentMapView } from "@/lib/rent-map/map-view";
import { MAP_MARKER_ZINDEX as layers } from "@/lib/rent-map/commute-hydration";
import { clusterProjectedPins } from "@/lib/rent-map/pin-cluster";
import type { LbsCoordinate } from "@/lib/lbs/provider";
import { mapPivotCopy as c, rentMapCopy } from "@/content/zh-cn";

type Props = { city: string; state: RentMapRenderState; onPoint: (id: string) => void; onMidpoint?: () => void;
  onHover?: (id?: string) => void; interactive?: boolean; bottomPadding?: number };
type Node = { pinId?: string; key: string; at: LbsCoordinate; layer: number; label: string; title: string; style: string; color?: number; act?: () => void };

function Diagram({ state, onPoint, onMidpoint, onHover, width, height, focus, zoom, expand }: Pick<Props, "state" | "onPoint" | "onMidpoint" | "onHover"> &
  { width: number; height: number; focus?: LbsCoordinate; zoom: number; expand: (at: LbsCoordinate) => void }) {
  const nodes: Node[] = [];
  if (state.anchorA) nodes.push({ key: "work-a", at: state.anchorA, layer: layers.anchor, label: "A", title: c.anchorA, style: "anchor-a" });
  if (state.anchorB) nodes.push({ key: "work-b", at: state.anchorB, layer: layers.anchor, label: "B", title: c.anchorB, style: "anchor-b" });
  if (state.midpoint) nodes.push({ key: "midpoint", at: state.midpoint, layer: layers.anchor - 1, label: c.midpoint, title: c.midpoint, style: "midpoint", act: onMidpoint });
  const locations = [...nodes.map(n => n.at), ...state.points.map(p => p.location)];
  if (!locations.length) return <p className="hf-map-empty">{c.emptyMap}</p>;

  const latitudes = locations.map(n => n.latitude), longitudes = locations.map(n => n.longitude);
  const south = Math.min(...latitudes), north = Math.max(...latitudes), west = Math.min(...longitudes), east = Math.max(...longitudes);
  const cos = Math.max(0.01, Math.cos((south + north) / 2 * Math.PI / 180));
  const scale = zoom * Math.min((width - 102) / Math.max((east - west) * cos, 0.006), (height - 140) / Math.max(north - south, 0.006));
  const relative = (coord: LbsCoordinate, focus?: LbsCoordinate) => ({
    x: width / 2 + (coord.longitude - (focus?.longitude ?? (east + west) / 2)) * cos * scale,
    y: height / 2 - (coord.latitude - (focus?.latitude ?? (north + south) / 2)) * scale,
  });
  const hover = state.points.find(p => p.id === state.hoveredId)?.location;
  const pixel = hover && relative(hover, focus);
  const outside = pixel && (pixel.x < 0 || pixel.x > width || pixel.y < 0 || pixel.y > height);
  const project = (coord: LbsCoordinate) => relative(coord, outside ? hover : focus);
  const clusters = clusterProjectedPins(state.points, project, {
    radiusPx: width < 600 ? 52 : 44, selectedId: state.selectedId, hoveredId: state.hoveredId,
  });
  for (const group of clusters) {
    if (group.kind === "cluster") {
      nodes.push({ key: "cluster-" + group.id, at: group.center, layer: layers.intersection,
        label: c.cluster(group.points.length), title: c.zoomCluster(group.points.map(p => "#" + p.tag.label).join("、")),
        style: "hf-map-cluster" + (group.intersectionCount ? " has-match" : ""), act: () => expand(group.center) });
    } else {
      const [point] = group.points;
      const selected = point.id === state.selectedId, hovered = point.id === state.hoveredId;
      nodes.push({ key: "listing-" + point.id, pinId: point.id, at: point.location, label: "#" + point.tag.label,
        layer: hovered || selected ? layers.selected : point.status === "intersection" ? layers.intersection : layers.listing,
        title: point.title + " · " + c.statuses[point.status], color: point.tag.color, act: () => onPoint(point.id),
        style: point.status + (selected ? " selected" : "") + (hovered ? " hovered" : "") });
    }
  }
  const placed: { x: number; y: number }[] = [];
  const offsets = [[0,0],[0,-48],[0,48],[-62,0],[62,0],[-62,-48],[62,48],[62,-48],[-62,48]];
  // Reserve uncluttered positions for anchors first, then paint them on top.
  const positioned = nodes.sort((a, b) => b.layer - a.layer).map(node => {
    const at = project(node.at);
    if (at.x < 0 || at.x > width || at.y < 0 || at.y > height) return null;
    const positions = offsets.map(([dx,dy]) => ({ x: at.x + dx, y: at.y + dy }));
    const p = positions.find(q => q.x >= 32 && q.x <= width - 32 && q.y >= 32 && q.y <= height - 32 && (q.x < width - 132 || q.y > 76) &&
      placed.every(prev => Math.abs(q.x - prev.x) >= 60 || Math.abs(q.y - prev.y) >= 46)) ?? at;
    placed.push(p);
    return { node, at, p };
  }).filter(item => item !== null);
  const a = state.anchorA && project(state.anchorA), b = state.anchorB && project(state.anchorB);
  return <svg width="100%" height={height} role="group" aria-label={c.schematic} className="hf-map-diagram">
    {a && b && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#667b70" strokeWidth="2" strokeDasharray="5 5"/>}
    {positioned.reverse().map(({ node, at, p }) => {
      return <g key={node.key}><title>{node.title}</title>
        <line x1={at.x} y1={at.y} x2={p.x} y2={p.y} stroke="currentColor"/><circle cx={at.x} cy={at.y} r="3" fill="currentColor"/>
        <foreignObject x={p.x - 31} y={p.y - 22} width="62" height="44">
          {node.act ? <button type="button" className={"hf-map-pin " + node.style} aria-label={node.label + " · " + node.title}
            onMouseEnter={node.pinId ? () => onHover?.(node.pinId) : undefined}
            onMouseLeave={node.pinId ? () => onHover?.() : undefined}
            onClick={node.act} style={node.color ? { "--tag-color": "var(--tag-" + node.color + ")" } as React.CSSProperties : undefined}>{node.label}</button> :
            <span className={"hf-map-pin " + node.style}>{node.label}</span>}
        </foreignObject></g>;
    })}
    <path d={`M16 ${height - 22}v5h60v-5`} fill="none" stroke="currentColor"/>
    <text x="16" y={height - 25} fontSize="11">{Math.round(60 / scale * 111320)} m</text>
  </svg>;
}

export function RentMapCanvas({ city, state, onPoint, onMidpoint, onHover, interactive = true, bottomPadding = 0 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const view = useRef<RentMapView | null>(null);
  const handlers = useRef({ onPoint, onMidpoint, onHover });
  useEffect(() => { handlers.current = { onPoint, onMidpoint, onHover }; }, [onPoint, onMidpoint, onHover]);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState({ width: 390, height: 440 });
  const [zoom, setZoom] = useState(1);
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
    createRentMapView(surface.current!, id => handlers.current.onPoint(id), () => handlers.current.onMidpoint?.(), city, id => handlers.current.onHover?.(id)).then(map => {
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
    if (latitude === undefined || longitude === undefined) return;
    if (ready) view.current?.focusLocation({ latitude, longitude });
    else {
      const frame = requestAnimationFrame(() => setFocus({ latitude, longitude }));
      return () => cancelAnimationFrame(frame);
    }
  }, [ready, latitude, longitude]);

  return <div ref={host} className="hf-rent-map-canvas hf-spatial-map" inert={!interactive}>
    <div ref={surface} className="hf-rent-map-surface" aria-label={c.title} style={{ position: "absolute", inset: 0, visibility: ready ? "visible" : "hidden" }}/>
    {!ready && <Diagram state={state} width={Math.max(180, size.width)} height={Math.max(190, size.height - bottomPadding)}
      focus={focus} zoom={zoom} expand={at => { setFocus(at); setZoom(z => z * 2.2); }}
      onHover={onHover} onPoint={onPoint} onMidpoint={onMidpoint}/>}
    <div className="hf-map-tools">
      {failed && <button type="button" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>{rentMapCopy.mapRetry}</button>}
      {(state.points.length > 0 || state.anchorA || state.anchorB || state.midpoint) &&
        <button type="button" onClick={() => { setFocus(undefined); setZoom(1); view.current?.fitAll(bottomPadding); }}>{c.all}</button>}
    </div>
    {!ready && <div className="hf-map-footnote" style={{ bottom: bottomPadding + 5 }}>{!hasKey ? c.noKey : failed ? c.failedMap : rentMapCopy.mapLoading}</div>}
  </div>;
}
