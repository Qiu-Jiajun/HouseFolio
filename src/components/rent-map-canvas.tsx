"use client";
import { useEffect, useRef, useState } from "react";
import { createRentMapView, type RentMapView } from "@/lib/rent-map/map-view";
import type { MapLocationRef } from "@/types/map-location";
import type { AmapPolygonPath } from "@/lib/lbs/amap-js-api-loader";
import type { RentGrid, RentPoint } from "@/types/rent-map";
import { rentMapCopy as c } from "@/content/zh-cn";

export function RentMapCanvas({ city, points, grids, work, range, onPoint, onGrid }: {
  city: string; points: RentPoint[]; grids: RentGrid[]; work?: MapLocationRef; range: AmapPolygonPath[];
  onPoint: (point: RentPoint) => void; onGrid: (grid: RentGrid) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const view = useRef<RentMapView | null>(null);
  const handlers = useRef({ onPoint, onGrid });
  useEffect(() => { handlers.current = { onPoint, onGrid }; }, [onPoint, onGrid]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    createRentMapView(container.current!, (point) => handlers.current.onPoint(point),
      (grid) => handlers.current.onGrid(grid), city).then((result) => {
      if (!active) { result.destroy(); return; }
      view.current = result; setReady(true);
    }).catch(() => { if (active) setError(c.mapError); });
    return () => { active = false; view.current?.destroy(); view.current = null; };
  }, [attempt, city]);
  useEffect(() => { if (ready) view.current?.render(points, grids, work, range); }, [ready, points, grids, work, range]);
  return <div className="hf-rent-map-canvas">
    <div ref={container} className="hf-rent-map-surface" aria-label={c.mapLabel} />
    {!ready && <div className="hf-rent-map-overlay" role="status"><div>{error || c.mapLoading}
      {error && <button className="hf-button mt-4" type="button" onClick={() => { setError(""); setReady(false); setAttempt((value) => value + 1); }}>{c.mapRetry}</button>}
    </div></div>}
    <div className="hf-rent-map-caption">{c.mapCaption}</div>
  </div>;
}
