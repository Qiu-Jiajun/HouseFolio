type PickStatus = "added" | "already_picked" | "limit_reached";
type Model = { listingId: string };
type Pair = [number, number];

export function parsePickSearchParams(search: string): string[] {
  const ids = new URLSearchParams(search).getAll("pick").flatMap(value => value.split(","));
  return [...new Set(ids.map(id => id.trim()).filter(Boolean))];
}

export function nextComparePicks(current: readonly string[], targetId: string, max = 4): { picks: string[]; status: PickStatus } {
  const picks = [...new Set(current.filter(Boolean))];
  if (picks.includes(targetId)) return { picks, status: "already_picked" };
  if (picks.length >= max) return { picks, status: "limit_reached" };
  return { picks: [...picks, targetId], status: "added" };
}

export function buildPortfolioPickHref(currentSearch: string, targetId: string, max = 4) {
  const { picks, status } = nextComparePicks(parsePickSearchParams(currentSearch), targetId, max);
  const view = new URLSearchParams(currentSearch).get("view");
  const params = new URLSearchParams();
  if (view) params.set("view", view);
  for (const id of picks) params.append("pick", id);
  return { href: "/portfolio?" + params, status, count: picks.length };
}

export function resolveFocusPairOnEnable(models: readonly Model[], currentPair: readonly [number, number], baselineId: string): Pair {
  const index = models.findIndex(model => model.listingId === baselineId);
  if (index < 0 || currentPair.includes(index)) return [...currentPair];
  return [index, currentPair[0]];
}

export function resolveFocusPairSwap(models: readonly Model[], currentPair: readonly [number, number],
  position: 0 | 1, nextIndex: number, baselineId: string) {
  const pair: Pair = [...currentPair];
  const replacesBaseline = models[pair[position]].listingId === baselineId;
  pair[position] = nextIndex;
  return { pair, nextBaselineId: replacesBaseline ? models[nextIndex].listingId : baselineId };
}
