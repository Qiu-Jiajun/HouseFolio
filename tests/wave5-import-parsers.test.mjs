import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
import { deflateRawSync } from "node:zlib";
const { parseImportBundle, parseImportText, readImportFiles } = load("@/lib/intake/import-bundle-parser");
const { mapTableRows } = load("@/lib/intake/tabular-import-parser");
const { readOpenZip, MAX_BUNDLE_BYTES } = load("@/lib/intake/open-zip-reader");
const { bundleCopy } = load("@/content/zh-cn");
const { createZipArchive } = load("@/lib/privacy/zip-archive");
const enc = new TextEncoder();
const body = [{ title: "纸间里", externalId: "A", photos: [{ path: "photos/a.jpg" }] }];
const json = JSON.stringify(body);

test("v1 envelope and bare rows only take listing inputs, never private state", () => {
  const raw = { format: "housefolio-import-bundle", bundleVersion: 1, listings: body };
  assert.deepEqual(parseImportBundle(raw).listings, parseImportText(json).bundle.listings);
  assert.throws(() => parseImportBundle({ ...raw, bundleVersion: 2 }));
  const [item] = parseImportBundle([{ ...body[0], id: "fake", tagNo: 8, status: "visited",
    externalCommute: [{ durationMinutes: "1小时04分", summary: "直达" }],
    precheckAnnotations: [{ title: "朝向" }], fieldEvidence: { area: "L3" } }]).listings;
  assert.equal(item.externalCommute[0].durationMinutes, 64);
  assert.equal(item.precheckAnnotations[0].source, "import");
  for (const key of ["tagNo", "status", "id", "fieldEvidence"]) assert.equal(key in item, false);
});

test("the copyable format contains only offline data instructions and a working example", () => {
  const prompt = bundleCopy.format;
  assert.doesNotMatch(prompt, /https?:|www\.|\.com\b|DOM|selector|cookie|loadPage|fetch\(|登录|绕过|采集|平台|站点|网站|访问|搜索|自动化/i);
  assert.equal(parseImportText(prompt.split("\n")[1]).bundle.listings[0].rent, 2500);
  assert.match(prompt, /仅将我提供的资料整理/);
});

test("multiple tables, markup, links, interval rent, area, time and editable columns", () => {
  const input = "| 名称 | 租金 | 面积 | 通勤 |\n|---|---|---|---|\n| **[纸间](https://example.invalid/a)** | 2400–2500 元/月 | `43.83㎡` | 1小时04分 |\n\n小表\n小区 | 时长\n---|---\n月影 | 55分钟";
  const { bundle, tables } = parseImportText(input);
  const [a,b] = bundle.listings;
  assert.deepEqual([a.title, a.rent, a.area, a.commuteMinutes, b.commuteMinutes], ["纸间",2400,43.83,64,55]);
  assert.equal(a.sourceUrl, "https://example.invalid/a");
  tables[1].mapping[1] = "notes";
  assert.equal(mapTableRows(tables)[1].notes, "55分钟");
  const csv = parseImportText('名称,备注,月租\n"花,园","有""窗""\n朝南","2,600"');
  assert.equal(csv.bundle.listings[0].notes, '有"窗"\n朝南');
  assert.equal(csv.bundle.listings[0].rent, 2600);
});

function zip(names) {
  return createZipArchive(names.map(name => ({ name, data: enc.encode(name.endsWith("json") ? json : "test") })));
}
function rename(bytes, from, to) {
  for (let i = 0; i < bytes.length; i++) {
    if (enc.encode(from).every((v, j) => bytes[i+j] === v)) bytes.set(to, i);
  }
  return bytes;
}
test("directory and ZIP strip one enclosing folder, handle both separators and ignore metadata", async () => {
  const bytes = zip(["box/", "box/listings.json", "box/photos/a.jpg", "box/Thumbs.db", "__MACOSX/info", ".DS_Store"]);
  rename(bytes, "box/photos/a.jpg", enc.encode("box\\photos\\a.jpg"));
  const folder = [new File([json], "listings.json"), new File(["test"], "a.jpg")];
  folder.forEach((f,i) => Object.defineProperty(f, "webkitRelativePath", { value: i ? "box/photos/a.jpg" : "box/listings.json" }));
  for (const files of [folder, [new File([bytes], "box.zip")]]) {
    const parsed = await readImportFiles(files);
    assert.equal(parsed.files.size, 2);
    assert.equal(await parsed.files.get(parsed.bundle.listings[0].photos[0].path).text(), "test");
  }
});
test("unflagged legacy Chinese file names and deflated data", async () => {
  const gbk = rename(zip(["xx.jpg"]), "xx", Uint8Array.of(0xd6,0xd0));
  const view = new DataView(gbk.buffer);
  view.setUint16(6, 0, true); view.setUint16(view.getUint32(gbk.length-6,true)+8, 0, true);
  assert.ok((await readOpenZip(gbk)).has("中.jpg"));
  const stored = zip(["x"]);
  const packed = deflateRawSync("test");
  const bytes = new Uint8Array(Buffer.concat([stored.subarray(0,31), packed, stored.subarray(35)]));
  const header = new DataView(bytes.buffer);
  const central = 31 + packed.length;
  header.setUint16(8,8,true); header.setUint32(18,packed.length,true);
  header.setUint16(central+10,8,true); header.setUint32(central+20,packed.length,true);
  header.setUint32(bytes.length-6,central,true);
  assert.equal(new TextDecoder().decode((await readOpenZip(bytes)).get("x")), "test");
});
test("unsafe paths, encrypted and oversized archives are rejected", async () => {
  for (const name of ["../x", "..\\x", "/abc", "C:/a"]) {
    await assert.rejects(readOpenZip(rename(zip(["abcd"]), "abcd", enc.encode(name))));
  }
  for (const kind of ["encrypted", "large"]) {
    const bytes = zip(["a"]);
    const view = new DataView(bytes.buffer), start = view.getUint32(bytes.length-6,true);
    if (kind === "large") view.setUint32(start+24,MAX_BUNDLE_BYTES+1,true);
    else view.setUint16(start+8,1,true);
    await assert.rejects(readOpenZip(bytes));
  }
});
