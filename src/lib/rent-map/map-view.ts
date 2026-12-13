import { getCityConfig } from "@/lib/lbs/city-config";
import { loadAmapJsApi, type AmapMap, type AmapJsApi, type AmapPolygonPath } from "@/lib/lbs/amap-js-api-loader";
import type { MapLocationRef } from "@/types/map-location";
import type { LbsCoordinate } from "@/lib/lbs/provider";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import type { IntersectionStatus } from "./commute-intersection";
import { MAP_MARKER_ZINDEX as layers } from "./commute-hydration";
import { mapPivotCopy as copy } from "@/content/zh-cn";

export type MapPin = { id: string; title: string; location: LbsCoordinate; tag: ListingTag; status: IntersectionStatus };
export type RentMapRenderState = {
  points: MapPin[]; anchorA?: MapLocationRef; anchorB?: MapLocationRef; midpoint?: LbsCoordinate;
  rangeA?: AmapPolygonPath[]; rangeB?: AmapPolygonPath[]; selectedId?: string; hoveredId?: string;
};
export type RentMapView = {
  render(state: RentMapRenderState): void;
  setInteractive(on: boolean): void;
  focusLocation(location: LbsCoordinate): void;
  fitAll(bottomPaddingPx?: number): void;
  destroy(): void;
};

export async function createRentMapView(container: HTMLDivElement,
  onPoint: (id: string) => void, onMidpoint: () => void, city?: string, onHover?: (id?: string) => void): Promise<RentMapView> {
  const api = await loadAmapJsApi();
  const map: AmapMap = new api.Map(container, { center: getCityConfig(city).center, zoom: 11, resizeEnable: true });
  const observer = new ResizeObserver(() => map.resize());
  observer.observe(container);

  function marker(location: LbsCoordinate, text: string, title: string, className: string, zIndex: number, activate?: () => void, color?: number, id?: string) {
    const label = document.createElement(activate ? "button" : "span");
    label.className = "hf-map-pin " + className;
    label.textContent = text;
    if (color) label.style.backgroundColor = "var(--tag-" + color + ")";
    if (activate) {
      label.setAttribute("type", "button");
      label.setAttribute("aria-label", title);
      label.addEventListener("click", activate);
      if (id) {
        label.addEventListener("mouseenter", () => onHover?.(id));
        label.addEventListener("mouseleave", () => onHover?.());
      }
    }
    map.add(new api.Marker({ position: [location.longitude, location.latitude], content: label, title, anchor: "center", zIndex }));
  }
  return {
    render(state) {
      map.clearMap();
      for (const [range, color] of [[state.rangeA, "#4569a0"], [state.rangeB, "#ae5d2c"]] as const) {
        for (const path of range ?? []) map.add(new api.Polygon({ path, fillColor: color, fillOpacity: 0.12, strokeColor: color, strokeWeight: 2 }));
      }
      const selected = state.points.find(point => point.id === state.selectedId);
      function listingMarker(point: MapPin) {
        const label = "#" + point.tag.label;
        const hovered = point.id === state.hoveredId;
        const layer = hovered || point === selected ? layers.selected : point.status === "intersection" ? layers.intersection : layers.listing;
        marker(point.location, label, [label, point.title, copy.statuses[point.status]].join(" · "),
          point.status + (point === selected ? " selected" : "") + (hovered ? " hovered" : ""), layer, () => onPoint(point.id), point.tag.color, point.id);
      }
      for (const point of state.points) if (point !== selected) listingMarker(point);
      if (selected) listingMarker(selected);
      if (state.midpoint) marker(state.midpoint, copy.midpoint, copy.midpoint, "midpoint", layers.anchor - 1, onMidpoint);
      if (state.anchorA) marker(state.anchorA, "A", copy.anchorA, "anchor-a", layers.anchor);
      if (state.anchorB) marker(state.anchorB, "B", copy.anchorB, "anchor-b", layers.anchor);
    },
    setInteractive(on) {
      map.setStatus?.({ dragEnable: on, zoomEnable: on, touchZoom: on, doubleClickZoom: on, keyboardEnable: on });
      container.inert = !on;
    },
    focusLocation(location) { map.setCenter([location.longitude, location.latitude]); },
    fitAll(bottomPaddingPx = 0) {
      map.setFitView(null, window.matchMedia("(prefers-reduced-motion: reduce)").matches, [48, 24, bottomPaddingPx + 16, 24]);
    },
    destroy() { observer.disconnect(); map.destroy(); },
  };
}
export async function getTransitReferenceRange(location: MapLocationRef, minutes: number): Promise<AmapPolygonPath[]> {
  const api: AmapJsApi = await loadAmapJsApi();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("公交参考范围查询超时，请使用逐房源通勤筛选。")), 12000);
    api.plugin("AMap.ArrivalRange", () => {
      if (!api.ArrivalRange) {
        window.clearTimeout(timer); reject(new Error("当前地图服务未提供公交范围能力。")); return;
      }
      new api.ArrivalRange().search([location.longitude, location.latitude], minutes, (status, result) => {
        window.clearTimeout(timer);
        // Polygon-only responses can report no_data (no POIs) while supplying valid bounds.
        if ((status === "complete" || status === "no_data") && result.info === "OK" && result.bounds?.length) resolve(result.bounds);
        else reject(new Error("当前服务未返回该时长的公交范围，请使用逐房源通勤筛选。"));
      }, { policy: "SUBWAY,BUS", resultType: "polygon" });
    });
  });
}
