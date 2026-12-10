import { getCityConfig } from "@/lib/lbs/city-config";
import { loadAmapJsApi, type AmapMap, type AmapJsApi, type AmapPolygonPath } from "@/lib/lbs/amap-js-api-loader";
import type { MapLocationRef } from "@/types/map-location";
import type { LbsCoordinate } from "@/lib/lbs/provider";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import type { IntersectionStatus } from "./commute-intersection";
import { mapPivotCopy as copy } from "@/content/zh-cn";

export type MapPin = { id: string; title: string; location: LbsCoordinate; tag: ListingTag; status: IntersectionStatus };
export type RentMapRenderState = {
  points: MapPin[]; anchorA?: MapLocationRef; anchorB?: MapLocationRef; midpoint?: LbsCoordinate;
  rangeA?: AmapPolygonPath[]; rangeB?: AmapPolygonPath[]; selectedId?: string;
};
export type RentMapView = {
  render(state: RentMapRenderState): void;
  setInteractive(on: boolean): void;
  focusLocation(location: LbsCoordinate): void;
  fitAll(bottomPaddingPx?: number): void;
  destroy(): void;
};

export async function createRentMapView(container: HTMLDivElement,
  onPoint: (id: string) => void, onMidpoint: () => void, city?: string): Promise<RentMapView> {
  const api = await loadAmapJsApi();
  const map: AmapMap = new api.Map(container, { center: getCityConfig(city).center, zoom: 11, resizeEnable: true });
  const observer = new ResizeObserver(() => map.resize());
  observer.observe(container);

  function marker(location: LbsCoordinate, text: string, title: string, className: string, activate?: () => void, color?: number) {
    const label = document.createElement(activate ? "button" : "span");
    label.className = "hf-map-pin " + className;
    label.textContent = text;
    if (color) label.style.backgroundColor = "var(--tag-" + color + ")";
    if (activate) {
      label.setAttribute("type", "button");
      label.setAttribute("aria-label", title);
      label.addEventListener("click", activate);
    }
    map.add(new api.Marker({ position: [location.longitude, location.latitude], content: label, title, anchor: "center" }));
  }
  return {
    render(state) {
      map.clearMap();
      for (const [range, color] of [[state.rangeA, "#4569a0"], [state.rangeB, "#ae5d2c"]] as const) {
        for (const path of range ?? []) map.add(new api.Polygon({ path, fillColor: color, fillOpacity: 0.12, strokeColor: color, strokeWeight: 2 }));
      }
      if (state.anchorA) marker(state.anchorA, "A", copy.anchorA, "anchor-a");
      if (state.anchorB) marker(state.anchorB, "B", copy.anchorB, "anchor-b");
      if (state.midpoint) marker(state.midpoint, copy.midpoint, copy.midpoint, "midpoint", onMidpoint);
      for (const point of state.points) {
        const label = "#" + point.tag.label;
        marker(point.location, label, [label, point.title, copy.statuses[point.status]].join(" · "),
          point.status + (state.selectedId === point.id ? " selected" : ""), () => onPoint(point.id), point.tag.color);
      }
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
