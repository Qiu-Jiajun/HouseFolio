import { getCityConfig } from "@/lib/lbs/city-config";
import { loadAmapJsApi, type AmapMap, type AmapJsApi, type AmapPolygonPath } from "@/lib/lbs/amap-js-api-loader";
import type { MapLocationRef } from "@/types/map-location";
import type { RentGrid, RentPoint } from "@/types/rent-map";
import { rentColor } from "./statistics";

export type RentMapView = {
  render(points: RentPoint[], grids: RentGrid[], work?: MapLocationRef,
    range?: AmapPolygonPath[]): void;
  destroy(): void;
};
export async function createRentMapView(container: HTMLDivElement,
  onPoint: (point: RentPoint) => void, onGrid: (grid: RentGrid) => void, city?: string): Promise<RentMapView> {
  const api = await loadAmapJsApi();
  const map: AmapMap = new api.Map(container, { center: getCityConfig(city).center, zoom: 11, resizeEnable: true });
  const observer = new ResizeObserver(() => map.resize());
  observer.observe(container);
  let fitted = false;
  let previousWork = "";
  let hadPoints = false;
  let previousRange: AmapPolygonPath[] | undefined;
  return {
    render(points, grids, work, range = []) {
      map.clearMap();
      const located = points.filter((point) => point.locationRef);
      const values = located.map((point) => point.rent);
      const bounds: [number, number] = [Math.min(...values), Math.max(...values)];
      for (const cell of grids) {
        const polygon = new api.Polygon({ path: cell.path, fillColor: rentColor(cell.median, bounds),
          fillOpacity: 0.38, strokeColor: "#fffaf2", strokeWeight: 1 });
        polygon.on("click", () => onGrid(cell)); map.add(polygon);
      }
      for (const point of located) {
        const location = point.locationRef!;
        const label = document.createElement("button");
        label.type = "button"; label.className = "hf-rent-marker";
        label.textContent = "¥" + point.rent.toLocaleString();
        label.style.borderColor = rentColor(point.rent, bounds);
        label.setAttribute("aria-label", point.title + "，月租" + point.rent + "元");
        label.addEventListener("click", (event) => { event.stopPropagation(); onPoint(point); });
        const marker = new api.Marker({ position: [location.longitude, location.latitude],
          content: label, title: point.title, anchor: "bottom-center" });
        marker.on("click", () => onPoint(point)); map.add(marker);
      }
      if (work) {
        const label = document.createElement("span"); label.className = "hf-work-marker"; label.textContent = "工作地点";
        map.add(new api.Marker({ position: [work.longitude, work.latitude], content: label, anchor: "bottom-center" }));
      }
      for (const path of range) map.add(new api.Polygon({ path, fillColor: "#4e6894",
        fillOpacity: 0.08, strokeColor: "#4e6894", strokeWeight: 2, strokeStyle: "dashed" }));
      const workKey = work ? work.longitude + "," + work.latitude : "";
      if ((!fitted || workKey !== previousWork || (!hadPoints && located.length > 0) ||
        (range.length > 0 && range !== previousRange)) && (located.length || work)) { map.setFitView(); fitted = true; }
      previousWork = workKey;
      hadPoints = located.length > 0;
      previousRange = range;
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
