export type RateLimitPolicy = {
  readonly id: string;
  readonly maxRequests: number;
  readonly windowMs: number;
};

export type RateLimitResult = {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
  readonly resetAt: number;
};

export interface RateLimitStore {
  consume(key: string, policy: RateLimitPolicy, now: number): RateLimitResult;
  clear(): void;
}

const windowMs = 60_000;
export const RATE_LIMIT_POLICIES = {
  aiCompare: { id: "aiCompare", maxRequests: 15, windowMs },
  aiContract: { id: "aiContract", maxRequests: 15, windowMs },
  aiVision: { id: "aiVision", maxRequests: 12, windowMs },
  aiIntake: { id: "aiIntake", maxRequests: 20, windowMs },
  lbsCommute: { id: "lbsCommute", maxRequests: 30, windowMs },
  lbsPoiResolve: { id: "lbsPoiResolve", maxRequests: 30, windowMs },
  syncUpload: { id: "syncUpload", maxRequests: 10, windowMs },
  syncDownload: { id: "syncDownload", maxRequests: 20, windowMs },
  lbsPoiRadar: { id: "lbsPoiRadar", maxRequests: 30, windowMs },
  lbsPoiTips: { id: "lbsPoiTips", maxRequests: 60, windowMs },
  lbsRentMap: { id: "lbsRentMap", maxRequests: 40, windowMs },
} as const satisfies Record<string, RateLimitPolicy>;

const maxEntries = 10_000;

class MemoryRateLimitStore implements RateLimitStore {
  private windows = new Map<string, { used: number; resetAt: number }>();
  private nextCleanup = 0;

  clear() {
    this.windows.clear();
    this.nextCleanup = 0;
  }

  consume(key: string, policy: RateLimitPolicy, now: number): RateLimitResult {
    if (now >= this.nextCleanup) {
      for (const [id, window] of this.windows) {
        if (window.resetAt <= now) this.windows.delete(id);
      }
      this.nextCleanup = now + windowMs;
    }

    let window = this.windows.get(key);
    if (!window || now >= window.resetAt) {
      if (!window && this.windows.size >= maxEntries) {
        // Keep active quotas intact until the next slot expires.
        const resetAt = this.nextCleanup;
        return { allowed: false, limit: policy.maxRequests, remaining: 0, resetAt,
          retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
      }
      window = { used: 0, resetAt: now + policy.windowMs };
      this.windows.set(key, window);
    }
    const allowed = window.used < policy.maxRequests;
    if (allowed) window.used++;
    return {
      allowed, limit: policy.maxRequests, remaining: policy.maxRequests - window.used,
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
      resetAt: window.resetAt,
    };
  }
}

const store: RateLimitStore = new MemoryRateLimitStore();

export function getClientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",", 1)[0].trim()
    || request.headers.get("x-real-ip")?.trim()
    || request.headers.get("cf-connecting-ip")?.trim()
    || "local-anonymous";
}

export function checkRateLimit(request: Request, policy: RateLimitPolicy, now = Date.now()): RateLimitResult {
  return store.consume(`${policy.id}:${getClientIp(request)}`, policy, now);
}

export function createRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    ...(!result.allowed && { "Retry-After": String(result.retryAfterSeconds) }),
  };
}

export function resetRateLimitStore(): void {
  store.clear();
}
