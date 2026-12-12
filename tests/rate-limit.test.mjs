import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { checkRateLimit, resetRateLimitStore, getClientIp } = load("@/lib/security/rate-limit");
const { zhCN, rentMapCopy } = load("@/content/zh-cn");
const request = (headers) => new Request("http://local.test", { method: "POST", headers, body: "invalid" });

test("client IP precedence, separate quotas and fixed window expiry", (t) => {
  t.after(resetRateLimitStore);
  const a = request({ "x-forwarded-for": "203.0.113.10, 192.0.2.1", "x-real-ip": "192.0.2.2" });
  const b = request({ "cf-connecting-ip": "203.0.113.11" });
  assert.equal(getClientIp(a), "203.0.113.10");
  assert.equal(getClientIp(b), "203.0.113.11");
  assert.equal(getClientIp(request({ "x-real-ip": "192.0.2.2" })), "192.0.2.2");
  assert.equal(getClientIp(request({})), "local-anonymous");
  const policy = { id: "fixture", maxRequests: 1, windowMs: 60_000 };
  assert.equal(checkRateLimit(a, policy, 0).remaining, 0);
  assert.equal(checkRateLimit(a, policy, 59_999).retryAfterSeconds, 1);
  assert.equal(checkRateLimit(b, policy, 59_999).allowed, true);
  assert.equal(checkRateLimit(a, policy, 60_000).allowed, true);
});

const message = zhCN.rateLimited;
test("sync relay GET and DELETE share one 20/min download quota", async t => {
  t.after(resetRateLimitStore);
  const { GET, DELETE } = load("@/app/api/sync/relay/route");
  const headers = { "x-real-ip": "203.0.113.77" };
  for (let i = 0; i < 20; i++) {
    const method = i % 2 ? "GET" : "DELETE";
    const response = await (method === "GET" ? GET : DELETE)(new Request("http://local.test", { method, headers }));
    assert.equal(response.status, 400);
  }
  for (const method of ["GET", "DELETE"]) {
    const response = await (method === "GET" ? GET : DELETE)(new Request("http://local.test", { method, headers }));
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.ok(Number(response.headers.get("retry-after")) > 0);
    assert.deepEqual(await response.json(), { error: "rate_limited", message });
  }
});

const cases = [
  ["sync/relay", 10, { error: "rate_limited", message }],
  ["ai/compare-explanation", 15, { ok: false, error: { code: "provider_rate_limited", message } }],
  ["ai/contract-review-explanation", 15, { code: "rate_limited", error: message }],
  ["ai/vision-extract", 12, { error: "rate_limited", message }],
  ["ai/listing-intake-parse", 20, { error: "rate_limited", message }],
  ["lbs/commute/transit", 30, { results: [], failures: [{ reason: message }], resolvedLocations: [] }],
  ["lbs/poi/resolve", 30, { message: "rate_limited" }],
  ["lbs/poi/radar", 30, { error: "rate_limited", message }],
  ["lbs/poi/tips", 60, { suggestions: [], message }],
  ["lbs/rent-map", 40, { message: rentMapCopy.rateLimited }],
];

for (const [route, maxRequests, body] of cases) {
  test(`${route} enforces its entry quota and exact safe 429 contract`, async (t) => {
    t.after(resetRateLimitStore);
    const { POST } = load(`@/app/api/${route}/route`);
    const headers = { "x-real-ip": "203.0.113.10", "content-type": "application/json" };
    for (let i = 0; i < maxRequests; i++) {
      assert.notEqual((await POST(request(headers))).status, 429);
    }
    const response = await POST(request(headers));
    assert.equal(response.status, 429);
    assert.match(response.headers.get("Retry-After"), /^[1-9]\d*$/);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("X-RateLimit-Remaining"), "0");
    assert.equal(response.headers.get("X-RateLimit-Limit"), String(maxRequests));
    assert.deepEqual(await response.json(), body);
    assert.notEqual((await POST(request({ ...headers, "x-real-ip": "203.0.113.11" }))).status, 429);
  });
}
