import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const { buildByokHeaders } = load("@/lib/byok/byok-headers");
const sample = {
  textModel: { baseUrl: "http://localhost:11434/v1", model: "paper-text", apiKey: "fixture-letter-token" },
  visionModel: { baseUrl: "http://127.0.0.1:11434/v1", model: "paper-eye", apiKey: "fixture-photo-token" },
  amapWebKey: "fixture-map-token",
};
function post(path, headers, body = {}) {
  return load("@/app/api/" + path + "/route").POST(new Request("http://localhost/api/" + path, {
    method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body),
  }));
}
const intake = { redactedText: "纸灯院一居每月两千四" };
const vision = { mode: "contract", images: ["data:image/png;base64,AAAA"] };

test("all nine routes reject malformed or private overrides before outbound traffic", async t => {
  const send = t.mock.method(globalThis, "fetch", async () => { throw Error(); });
  for (const path of ["ai/compare-explanation", "ai/contract-review-explanation", "ai/listing-intake-parse",
    "ai/vision-extract", "lbs/commute/transit", "lbs/poi/radar", "lbs/poi/resolve", "lbs/poi/tips", "lbs/rent-map"]) {
    const scope = path.startsWith("lbs") ? "amap" : path.includes("vision") ? "vision" : "text";
    const headers = buildByokHeaders(scope, sample);
    if (scope === "amap") headers["x-housefolio-byok-amap-key"] += ",invalid";
    else headers[Object.keys(headers).find(k => k.endsWith("base-url"))] = "https://10.9.1.1";
    const r = await post(path, headers);
    assert.equal(r.status, 400, path);
    assert.doesNotMatch(await r.text(), /fixture-/);
  }
  assert.equal(send.mock.calls.length, 0);
});

test("per-request text and vision use distinct models, never follow redirects or echo failures", async t => {
  const before = process.env.DEEPSEEK_API_KEY;
  const messages = [];
  for (const name of ["warn", "error", "log"]) t.mock.method(console, name, (...args) => messages.push(String(args)));
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([String(url), options.headers.Authorization, JSON.parse(options.body).model, options.redirect]);
    if (calls.length > 2) throw Error(options.headers.Authorization);
    const content = calls.length === 1 ? '{"rent":2400}' : "纸灯院合同";
    return Response.json({ choices: [{ message: { content } }] });
  });
  const reply = await post("ai/listing-intake-parse", buildByokHeaders("text", sample), intake);
  assert.equal((await reply.json()).fields.rent, 2400);
  const photo = await post("ai/vision-extract", buildByokHeaders("vision", sample), vision);
  assert.equal((await photo.json()).extractedText, "纸灯院合同");
  assert.deepEqual(calls, [sample.textModel, sample.visionModel].map(m =>
    ["http://127.0.0.1:11434/v1/chat/completions", "Bearer " + m.apiKey, m.model, "error"]));
  const failed = await post("ai/listing-intake-parse", buildByokHeaders("text", sample), intake);
  assert.equal(failed.status, 502);
  assert.doesNotMatch(await failed.text() + JSON.stringify([...failed.headers]) + messages.join(), /fixture-/);
  assert.equal(process.env.DEEPSEEK_API_KEY, before);
});

test("concurrent map lookups retain separate keys and shared throttling without changing defaults", async t => {
  const before = process.env.AMAP_API_KEY;
  const keys = [];
  t.mock.method(globalThis, "fetch", async url => {
    keys.push(new URL(url).searchParams.get("key"));
    return Response.json({ status: "1", tips: [] });
  });
  const inputs = [sample.amapWebKey, "fixture-other-map"];
  const replies = await Promise.all(inputs.map(amapWebKey => post("lbs/poi/tips",
    buildByokHeaders("amap", { amapWebKey }), { keywords: "纸灯院", city: "110000" })));
  for (const r of replies) {
    assert.equal(r.status, 200);
    assert.doesNotMatch(await r.text(), /fixture-/);
  }
  assert.deepEqual(keys.sort(), inputs.sort());
  assert.equal(process.env.AMAP_API_KEY, before);
});
