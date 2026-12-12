import type { PoiCategorySummary, SearchNearbyPoiInput } from "./provider";

export const DEFAULT_AMAP_QPS_LIMIT = 3;
export const DEFAULT_AMAP_QPS_WINDOW_MS = 1050;
const MAX_ENTRIES = 200;

interface ThrottleConfig {
  windowMs: number;
  retryDelaysMs: readonly [number, number];
  ttlMs: number;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

const defaults: ThrottleConfig = {
  windowMs: DEFAULT_AMAP_QPS_WINDOW_MS,
  retryDelaysMs: [550, 1150],
  ttlMs: 15 * 60_000,
  now: () => performance.now(),
  sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
};

interface AmapState {
  config: ThrottleConfig;
  starts: number[];
  tail: Promise<void>;
  radar: Map<string, { expiresAt: number; rows: PoiCategorySummary[] }>;
  inFlight: Map<string, Promise<PoiCategorySummary[]>>;
}

// Next.js can bundle the same provider separately for different server routes.
const host = globalThis as typeof globalThis & { __housefolioAmap?: AmapState };
const state: AmapState = host.__housefolioAmap ??= {
  config: defaults, starts: [], tail: Promise.resolve(), radar: new Map(), inFlight: new Map(),
};

export class AmapProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AmapProviderError";
  }
}

function qpsLimit() {
  const limit = Number(process.env.AMAP_QPS_LIMIT?.trim() || DEFAULT_AMAP_QPS_LIMIT);
  return Number.isFinite(limit) ? Math.max(1, Math.min(50, Math.trunc(limit))) : DEFAULT_AMAP_QPS_LIMIT;
}

export function acquireAmapSlot(): Promise<void> {
  // Serialize reservations only. Requests already dispatched can run in parallel.
  const slot = state.tail.then(async () => {
    const limit = qpsLimit();
    const { starts, config } = state;
    while (true) {
      const now = config.now();
      while (starts.length && now - starts[0] >= config.windowMs) starts.shift();
      if (starts.length < limit) {
        starts.push(now);
        return;
      }
      await config.sleep(Math.ceil(starts[0] + config.windowMs - now));
    }
  });
  state.tail = slot.catch(() => {});
  return slot;
}

function isQpsError(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const { status, infocode, info, errcode } = data as Record<string, unknown>;
  return errcode === 10021 || (status === "0" &&
    (infocode === "10021" || info === "CUQPS_HAS_EXCEEDED_THE_LIMIT"));
}

export async function fetchAmapJsonWithRetry<T>(
  url: string,
  { retryDelaysMs = state.config.retryDelaysMs, sleep = state.config.sleep }:
    Partial<Pick<ThrottleConfig, "retryDelaysMs" | "sleep">> = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await acquireAmapSlot();
    const response = await fetch(url, {
      method: "GET", cache: "no-store", signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status !== 429 || attempt >= retryDelaysMs.length) {
        throw new AmapProviderError(`Amap request failed with HTTP ${response.status}.`);
      }
    } else {
      const data: T = await response.json();
      if (!isQpsError(data)) return data;
      if (attempt >= retryDelaysMs.length) throw new AmapProviderError("Amap QPS limit exceeded (10021).");
    }
    await sleep(retryDelaysMs[attempt]);
  }
}

export async function cachedAmapRadar(
  { center, radiusMeters, categories }: Required<SearchNearbyPoiInput>,
  scan: () => Promise<PoiCategorySummary[]>,
): Promise<PoiCategorySummary[]> {
  const { config } = state;
  const key = [center.longitude.toFixed(4), center.latitude.toFixed(4), radiusMeters,
    [...categories].sort().join(",")].join("|");
  const cached = state.radar.get(key);
  let rows = cached && cached.expiresAt > config.now() ? cached.rows : undefined;
  if (!rows) {
    state.radar.delete(key);
    let pending = state.inFlight.get(key);
    if (!pending) {
      pending = scan().then(result => {
        if (state.radar.size >= MAX_ENTRIES) {
          const [oldest] = state.radar.keys();
          state.radar.delete(oldest);
        }
        state.radar.set(key, { rows: result, expiresAt: config.now() + config.ttlMs });
        return result;
      }).finally(() => { state.inFlight.delete(key); });
      state.inFlight.set(key, pending);
    }
    rows = await pending;
  }
  // The key ignores category order, but each caller gets its own requested order.
  return structuredClone(rows).sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category));
}

export function resetAmapThrottleForTests() {
  state.starts.length = 0;
  state.tail = Promise.resolve();
  state.radar.clear();
  state.inFlight.clear();
}

export function configureAmapThrottleForTests(override: Partial<ThrottleConfig> | null) {
  state.config = { ...defaults, ...override };
  resetAmapThrottleForTests();
}
