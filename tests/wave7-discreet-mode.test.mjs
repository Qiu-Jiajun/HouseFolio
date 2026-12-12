import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });

test("one tap hides sensitive values for this session only and changes no backup data", t => {
  const mode = load("@/lib/local-store/discreet-mode");
  const local = load("@/lib/privacy/local-data");
  const data = new Map();
  const tab = () => {
    const values = new Map();
    return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key) };
  };
  globalThis.window = Object.assign(new EventTarget(), { localStorage: { getItem: key => data.get(key) ?? null },
    sessionStorage: tab() });
  const dataset = {};
  globalThis.document = { documentElement: { dataset } };
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const snapshot = () => JSON.stringify({ ...local.getLocalHouseFolioDataSnapshot(), exportedAt: "" });
  const before = snapshot();
  let changes = 0;
  const unsubscribe = mode.subscribeDiscreet(() => changes++);
  assert.equal(mode.isDiscreet(), false);
  mode.toggleDiscreet();
  assert.equal(dataset.discreet, "true");
  assert.equal(mode.isDiscreet(), true);
  assert.equal(snapshot(), before);
  const first = window.sessionStorage;
  window.sessionStorage = tab();
  assert.equal(mode.isDiscreet(), false);
  window.sessionStorage = first;
  assert.equal(mode.isDiscreet(), true);
  mode.toggleDiscreet();
  assert.equal(changes, 2);
  assert.equal(dataset.discreet, undefined);
  unsubscribe();
  assert.equal(data.size, 0);
});
