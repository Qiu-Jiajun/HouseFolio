import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const store = load("@/lib/local-store/byok-credentials");
const { normalizeByokBaseUrl, readByokFromRequest, InvalidByok } = load("@/lib/byok/byok-headers");
const { BYOK_PRESETS } = load("@/types/byok");
const sample = {
  textModel: { ...BYOK_PRESETS.deepseek, preset: "deepseek", apiKey: "fiction-text-credential" },
  visionModel: { ...BYOK_PRESETS.openai, apiKey: "fiction-vision-credential" },
  amapWebKey: "fiction-location-credential",
};

function setup(t) {
  const db = new Map();
  globalThis.window = Object.assign(new EventTarget(), { localStorage: {
    getItem: k => db.get(k) ?? null, setItem: (k, v) => db.set(k, String(v)), removeItem: k => db.delete(k),
  } });
  t.after(() => { delete globalThis.window; });
  const photos = load("@/lib/storage/photos");
  t.mock.method(photos, "getAllPhotos", async () => []);
  t.mock.method(photos, "getListingPhotos", async () => []);
  db.set("housefolio:listings", JSON.stringify([{ id: "fiction", tagNo: 1, title: "纸灯院", rent: 2400,
    layout: "一居", district: "示例区", addressHint: "纸灯院", status: "watching", sourcePlatform: "manual",
    createdAt: "2026-12-12T00:00:00Z" }]));
  return db;
}

test("isolated credentials stay out of JSON, ZIP, decrypted sync, decision brief and workspace", async t => {
  const db = setup(t);
  const local = load("@/lib/privacy/local-data");
  const imports = load("@/lib/privacy/local-data-import");
  const { buildFullHouseFolioArchiveBytes } = load("@/lib/privacy/full-archive");
  const { parseZipArchive } = load("@/lib/privacy/zip-archive");
  const { generateSyncSecret, encryptArchiveBytes, decryptArchiveBytes } = load("@/lib/sync/e2ee-crypto");
  const { buildAiDecisionBrief } = load("@/lib/ai/decision-context-export");
  const { syncLocalVault } = load("@/lib/vault/local-vault-mirror");
  store.saveByokCredentials(sample);
  const key = store.BYOK_CREDENTIALS_STORAGE_KEY;
  assert.equal(key, "housefolio:byok-credentials");
  assert.deepEqual(JSON.parse(db.get(key)), sample);
  assert.ok(!local.HOUSEFOLIO_LOCAL_STORAGE_KEYS.some(item => item.key === key));
  assert.ok(!imports.IMPORTABLE_HOUSEFOLIO_LOCAL_STORAGE_KEYS.includes(key));
  const files = new Map();
  await syncLocalVault({ getDirectoryHandle: async () => ({}), getFileHandle: async name => ({
    createWritable: async () => ({ write: async data => files.set(name, data), close: async () => {} }),
  }) });
  assert.equal(files.size, 2);
  const exported = JSON.stringify(local.getLocalHouseFolioDataSnapshot());
  const brief = await buildAiDecisionBrief(["fiction"]);
  assert.equal(brief.context.listings.length, 1);
  const zip = await buildFullHouseFolioArchiveBytes();
  const secret = generateSyncSecret();
  const bytes = await decryptArchiveBytes(await encryptArchiveBytes(zip, secret), secret);
  assert.deepEqual(bytes, zip);
  const entries = await parseZipArchive(bytes);
  for (const data of [exported, JSON.stringify(brief), ...files.values(),
    ...Array.from(entries.values(), b => new TextDecoder().decode(b))]) {
    assert.doesNotMatch(data, /fiction-(text|vision|location)-credential|byok-credentials/);
  }
  imports.applyHouseFolioLocalDataImportPayload(imports.parseHouseFolioLocalDataImportJson(exported).payload);
  assert.deepEqual(store.getByokCredentials(), sample);
  store.clearByokCredentials();
  assert.equal(db.has(key), false);
  assert.ok(db.has("housefolio:listings"));
});

test("only one scope is sent and optional local credentials have a placeholder", t => {
  setup(t);
  assert.deepEqual(store.byokHeaders("text"), { "Content-Type": "application/json" });
  store.saveByokCredentials(sample);
  for (const [scope, expected] of [["text", sample.textModel.apiKey], ["vision", sample.visionModel.apiKey], ["amap", sample.amapWebKey]]) {
    const headers = store.byokHeaders(scope);
    assert.deepEqual(Object.values(headers).filter(v => v.endsWith("credential")), [expected]);
    const request = new Request("https://example.org", { headers });
    const parsed = readByokFromRequest(request, scope);
    assert.equal(parsed.apiKey ?? parsed, expected);
    assert.equal(readByokFromRequest(request, scope === "text" ? "vision" : "text"), undefined);
  }
  store.saveByokCredentials({ textModel: { ...BYOK_PRESETS.ollama, apiKey: "" } });
  assert.equal(store.getByokCredentials().textModel.apiKey, "ollama");
});

test("both sides reject unsafe destinations, malformed models and incomplete headers", t => {
  setup(t);
  for (const url of ["http://example.org", "https://u:p@example.org", "https://example.org/?a", "https://example.org/#",
    "http://127.1", "https://127.0.0.1", "https://0.0.0.0", "https://10.1.2.3", "https://0x7f000001",
    "https://172.16.1.1", "https://172.31.1.1", "https://192.168.0.1", "https://169.254.0.1",
    "https://100.64.1.1", "https://100.127.1.1", "https://[::1]", "https://[fc00::1]", "https://[fe80::1]",
    "https://[::ffff:127.0.0.1]", "https://app.internal", "https://app.local.", "https://box.local"]) {
    assert.throws(() => store.saveByokCredentials({ textModel: { ...sample.textModel, baseUrl: url } }), InvalidByok);
    const request = new Request("https://example.org", { headers: { "x-housefolio-byok-base-url": url,
      "x-housefolio-byok-api-key": "temporary", "x-housefolio-byok-model": "sample" } });
    assert.throws(() => readByokFromRequest(request, "text"), InvalidByok);
  }
  for (const value of ["", "line\nbreak", "a".repeat(161)]) {
    assert.throws(() => store.saveByokCredentials({ textModel: { ...sample.textModel, model: value } }), InvalidByok);
  }
  assert.throws(() => readByokFromRequest(new Request("https://example.org", {
    headers: { "x-housefolio-byok-api-key": "temporary" } }), "text"), InvalidByok);
  for (const url of ["http://localhost:11434/v1", "https://model.example.org/v1", "https://[2606:4700:4700::1111]"]) {
    assert.equal(normalizeByokBaseUrl(url + "/"), url);
  }
});
