export type SheetSnap = "peek" | "half" | "full";
const snaps: SheetSnap[] = ["peek", "half", "full"];

export function resolveSheetKeySnap(current: SheetSnap, key: string): SheetSnap {
  const index = snaps.indexOf(current);
  switch (key) {
    case "Home": return "peek";
    case "End": return "full";
    case "ArrowUp": return snaps[Math.min(2, index + 1)];
    case "ArrowDown": return snaps[Math.max(0, index - 1)];
    case "Enter": case "Space": case " ": return current === "half" ? "peek" : "half";
    default: return current;
  }
}

export function resolveSheetDragSnap(current: SheetSnap, deltaY: number, velocityPxPerMs: number,
  currentHeightPx: number, snapHeights: Record<SheetSnap, number>): SheetSnap {
  if (Math.abs(deltaY) < 8) return resolveSheetKeySnap(current, "Enter");
  if (Math.abs(velocityPxPerMs) > 0.5) return resolveSheetKeySnap(current, deltaY < 0 ? "ArrowUp" : "ArrowDown");
  const height = currentHeightPx - deltaY;
  return snaps.reduce((best, next) => Math.abs(snapHeights[next] - height) < Math.abs(snapHeights[best] - height) ? next : best, current);
}
