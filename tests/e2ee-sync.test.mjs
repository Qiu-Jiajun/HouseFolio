import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const cryptoApi = load("@/lib/sync/e2ee-crypto");
const { generateSyncSecret, normalizeSyncSecret, encryptArchiveBytes, decryptArchiveBytes, isE2eeEnvelopeBytes,
  buildSyncPairingUrl, parseSyncPairingHash } = cryptoApi;
const relay = load("@/lib/sync/relay-store");
const { GET, POST, DELETE } = load("@/app/api/sync/relay/route");
const { resetRateLimitStore } = load("@/lib/security/rate-limit");
const { encodeQrMatrix, renderQrSvg } = load("@/lib/sync/qr-svg");
const { buildFullHouseFolioArchiveBytes } = load("@/lib/privacy/full-archive");
const photos = load("@/lib/storage/photos");
const secret = "2ABC-3DEF";
const url = "http://local.test/api/sync/relay";
const send = (body, type = "application/octet-stream") => POST(new Request(url, { method: "POST", body, headers: { "content-type": type } }));
const get = code => GET(new Request(url + "?code=" + code));
test.afterEach(() => { relay.resetRelayStore(); resetRateLimitStore(); });

test("HFENC1 encrypts a full archive, rejects a different secret and authenticates the ciphertext", async t => {
  globalThis.window = { localStorage: { getItem: () => null } };
  t.after(() => { delete globalThis.window; });
  t.mock.method(photos, "getAllPhotos", async () => []);
  const zip = await buildFullHouseFolioArchiveBytes();
  const encrypted = await encryptArchiveBytes(zip, secret);
  const again = await encryptArchiveBytes(zip, secret);
  assert.ok(isE2eeEnvelopeBytes(encrypted));
  assert.equal(new TextDecoder().decode(encrypted.slice(0, 6)), "HFENC1");
  assert.equal(encrypted[6], 1);
  assert.equal(encrypted.length, zip.length + 51);
  assert.notDeepEqual(encrypted.slice(7, 23), again.slice(7, 23));
  assert.notDeepEqual(encrypted.slice(23, 35), again.slice(23, 35));
  assert.deepEqual(await decryptArchiveBytes(encrypted, "2abc 3def"), zip);
  await assert.rejects(decryptArchiveBytes(encrypted, "3ABC-3DEF"));
  for (const offset of [0,6,7,23,35,encrypted.length-1]) {
    const changed = encrypted.slice(); changed[offset] ^= 1;
    await assert.rejects(decryptArchiveBytes(changed, secret));
  }
});

test("pairing uses a six digit query and a fragment-only secret", () => {
  const key = generateSyncSecret();
  assert.match(key, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  assert.equal(normalizeSyncSecret(key), key.replace("-", ""));
  assert.throws(() => normalizeSyncSecret("0IOL-1111"));
  const link = new URL(buildSyncPairingUrl("https://example.test", "123456", key));
  assert.equal(link.pathname + link.search, "/settings?syncCode=123456");
  assert.equal(parseSyncPairingHash(link.hash), key);
  assert.equal(parseSyncPairingHash("#k=O000-1234"), null);
  assert.equal(parseSyncPairingHash("#sync"), null);
});

test("QR M byte capacities, finder rings, timing, version selection and safe SVG", () => {
  for (const [index, capacity] of [14,26,42,62,84,106,122,152].entries()) {
    const { size, version, modules } = encodeQrMatrix("x".repeat(capacity));
    assert.equal(version, index+1); assert.equal(size, 21 + 4*index);
    for (const [x,y] of [[0,0],[size-7,0],[0,size-7]]) {
      for(let i=0;i<7;i++) for(let j=0;j<7;j++)
        assert.equal(modules[y+i][x+j], Math.max(Math.abs(i-3),Math.abs(j-3)) !== 2);
    }
    for(let i=8;i<size-8;i++) assert.equal(modules[6][i], i%2 === 0);
  }
  for (const origin of ["http://localhost:3000","https://"+"a".repeat(55)+".example.org"]) {
    const svg = renderQrSvg(buildSyncPairingUrl(origin,"123456",secret));
    assert.match(svg,/viewBox="0 0 \d+ \d+"/); assert.doesNotMatch(svg,/script|2ABC|https:\/\//);
  }
  assert.throws(()=>encodeQrMatrix("x".repeat(153)));
});

test("relay rejects plaintext, bad MIME, truncated envelopes and actual oversized streams", async () => {
  for(const [body,type,status] of [["{}",undefined,400],["PK\u0003\u0004",undefined,400],["{}", "application/json",415],
    ["HFENC1",undefined,400],[new Uint8Array(relay.MAX_PAYLOAD_BYTES+1),undefined,413]]) {
    const response = await send(body,type);
    assert.equal(response.status,status);assert.equal(response.headers.get("cache-control"),"no-store");
  }
});

test("ciphertext relay returns exact bytes three times, expires, and supports immediate deletion", async () => {
  const bytes = await encryptArchiveBytes(new Uint8Array([7,8]),secret);
  const response = await send(bytes);
  const drop = await response.json();
  assert.match(drop.code,/^[1-9]\d{5}$/);assert.equal(drop.sizeBytes,bytes.length);
  assert.equal(response.headers.get("cache-control"),"no-store");
  for(let n=2;n>=0;n--) {
    const result = await get(drop.code);
    assert.equal(result.headers.get("X-Sync-Remaining-Downloads"),String(n));
    assert.equal(result.headers.get("cache-control"),"no-store");
    assert.deepEqual(new Uint8Array(await result.arrayBuffer()),bytes);
  }
  assert.equal((await get(drop.code)).status,404);
  const expired=relay.createRelayDrop(bytes,Date.now()-relay.TTL_MS);
  assert.equal((await get(expired.code)).status,404);
  const second=relay.createRelayDrop(bytes);
  const del=await DELETE(new Request(url+"?code="+second.code,{method:"DELETE"}));
  assert.deepEqual(await del.json(),{deleted:true});
  assert.equal((await get(second.code)).status,404);
  for(let i=0;i<relay.MAX_ENTRIES;i++)relay.createRelayDrop(bytes);
  assert.equal((await send(bytes)).status,503);
});
