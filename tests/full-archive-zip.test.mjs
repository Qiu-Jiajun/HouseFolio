import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const draft = { id: "a", title: "北京候选", status: "draft", layout: "", district: "", addressHint: "", sourcePlatform: "manual", createdAt: "2026-12-01" };

beforeEach(() => {
  const rows = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: k => rows.get(k) ?? null, setItem: (k,v) => rows.set(k,String(v)), removeItem: k => rows.delete(k),
    },
  });
});

const { createZipArchive, parseZipArchive, isZipBytes } = load("@/lib/privacy/zip-archive");
const { buildFullHouseFolioArchiveBytes, parseFullHouseFolioArchive, applyFullHouseFolioArchive } = load("@/lib/privacy/full-archive");
const photoStore = load("@/lib/storage/photos");
const { setPhotoCategory, removePhotoCategories, PHOTO_CATEGORIES_KEY } = load("@/lib/storage/photo-categories");
const { saveLocalListing, loadLocalListings } = load("@/lib/local-store/listings");
const { clearLocalHouseFolioData, getLocalHouseFolioDataSnapshot } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson, applyHouseFolioLocalDataImportPayload } = load("@/lib/privacy/local-data-import");
const enc = new TextEncoder(), dec = new TextDecoder();

test("STORE 中文文件名、CRC 校验与路径校验",async () => {
  const zip = createZipArchive([{name:"照片/卧室.png",data:enc.encode("photo")}]);
  assert.ok(isZipBytes(zip));
  assert.equal(dec.decode((await parseZipArchive(zip)).get("照片/卧室.png")),"photo");
  const corrupt = zip.slice(); corrupt[30+enc.encode("照片/卧室.png").length] ^= 1;
  await assert.rejects(parseZipArchive(corrupt));
  for (const name of ["../evil","/outside","C:/photo","\\outside"]) {
    assert.throws(()=>createZipArchive([{name,data:enc.encode("x")}]));
    const original = "a".repeat(name.length);
    const changed = createZipArchive([{name:original,data:enc.encode("x")}]);
    changed.set(enc.encode(name),30); changed.set(enc.encode(name),30+name.length+1+46);
    await assert.rejects(parseZipArchive(changed));
  }
});
test("标准 DEFLATE 条目可导入",async () => {
  const data = enc.encode("raw deflate data ".repeat(25)), name="x";
  const store = createZipArchive([{name,data}]);
  const packed = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  const central = 31+packed.length;
  const zip = new Uint8Array(store.length - data.length + packed.length);
  zip.set(store.subarray(0,31)); zip.set(packed,31); zip.set(store.subarray(31+data.length),central);
  const header = new DataView(zip.buffer);
  header.setUint16(8,8,true); header.setUint32(18,packed.length,true);
  header.setUint16(central+10,8,true); header.setUint32(central+20,packed.length,true);
  header.setUint32(zip.length-6,central,true);
  assert.deepEqual((await parseZipArchive(zip)).get(name),data);
});

function mockPhotos(t) {
  const stamp = "2026-12-09T11:00:00Z";
  const seed = ["defect","living"].map((category,i) => ({
    id:"p"+i,listingId:draft.id,fileName:"证据"+i+".png",mimeType:"image/png",sizeBytes:3,
    isCover:i===0,category,createdAt:stamp,updatedAt:stamp,sourceBlob:new Blob(["abc"],{type:"image/png"}),
    ...(i===0 ? {thumbnailObjectKey:"thumb",thumbnailBlob:new Blob(["t"],{type:"image/webp"})} : {}),
  }));
  const rows = new Map(seed.map(r=>[r.id,r]));
  t.mock.method(photoStore,"getAllPhotos",async()=>[...rows.values()]);
  t.mock.method(photoStore,"getListingPhotoBlob",async id=>({blob:rows.get(id).sourceBlob}));
  t.mock.method(photoStore,"getListingPhotoThumbnailBlob",async id=>({blob:rows.get(id).thumbnailBlob}));
  t.mock.method(photoStore,"clearAllListingPhotos",async()=>{rows.clear();removePhotoCategories({});});
  t.mock.method(photoStore,"restorePhoto",async p=>{rows.set(p.id,p); if(p.category)setPhotoCategory(p.listingId,p.id,p.category);return p;});
  for (const r of seed) setPhotoCategory(r.listingId,r.id,r.category);
  return rows;
}

test("两张照片、缩略图、封面、分类及结构化数据完整往返，只发一次通知", async t=>{
  const rows=mockPhotos(t); saveLocalListing(draft);
  const bytes=await buildFullHouseFolioArchiveBytes();
  const parsed=await parseFullHouseFolioArchive(bytes);
  assert.deepEqual([parsed.photoCount,parsed.photoTotalBytes],[2,7]);
  const json=getLocalHouseFolioDataSnapshot();
  await photoStore.clearAllListingPhotos(); clearLocalHouseFolioData(); await Promise.resolve();
  let count=0; window.addEventListener("housefolio-updated",()=>count++);
  await applyFullHouseFolioArchive(parsed); await Promise.resolve();
  assert.equal(count,1); assert.equal(loadLocalListings()[0].id,draft.id);
  assert.equal(rows.get("p0").isCover,true); assert.equal(rows.get("p1").category,"living");
  assert.equal(await rows.get("p0").thumbnailBlob.text(),"t"); assert.equal(await rows.get("p1").sourceBlob.text(),"abc");
  assert.equal(JSON.parse(window.localStorage.getItem(PHOTO_CATEGORIES_KEY)).length,2);
  const legacy=parseHouseFolioLocalDataImportJson(JSON.stringify(json));
  assert.equal(legacy.ok,true); applyHouseFolioLocalDataImportPayload(legacy.payload);
  assert.equal(loadLocalListings()[0].title,draft.title);
});
test("预检拒绝非法 MIME、缺图及单图超过 5 MB",async t=>{
  mockPhotos(t); saveLocalListing(draft);
  const entries=await parseZipArchive(await buildFullHouseFolioArchiveBytes());
  const original=dec.decode(entries.get("manifest.json"));
  for(const kind of ["mime","missing","size"]){
    const manifest=JSON.parse(original); const copy=new Map(entries); const photo=manifest.photos[0];
    if(kind==="mime")photo.mimeType="image/svg+xml";
    if(kind==="missing")copy.delete(photo.path);
    if(kind==="size"){photo.sizeBytes=5*1024*1024+1;copy.set(photo.path,new Uint8Array(photo.sizeBytes));}
    copy.set("manifest.json",enc.encode(JSON.stringify(manifest)));
    await assert.rejects(parseFullHouseFolioArchive(createZipArchive([...copy].map(([name,data])=>({name,data})))));
  }
});
test("第二张照片恢复失败，回滚本机数据及原照片后只通知一次",async t=>{
  const rows=mockPhotos(t); saveLocalListing(draft);
  const parsed=await parseFullHouseFolioArchive(await buildFullHouseFolioArchiveBytes());
  saveLocalListing({...draft,id:"pre-import"}); await Promise.resolve();
  const before=getLocalHouseFolioDataSnapshot().items.map(({key})=>[key,window.localStorage.getItem(key)]);
  const restore = photoStore.restorePhoto;
  let writes=0,events=0;
  t.mock.method(photoStore,"restorePhoto", async photo=>{if(++writes===2) throw Error("photo failure");return restore(photo);});
  window.addEventListener("housefolio-updated",()=>events++);
  await assert.rejects(applyFullHouseFolioArchive(parsed),/photo failure/); await Promise.resolve();
  assert.equal(events,1); assert.equal(rows.size,2);
  for(const [key,value] of before)assert.equal(window.localStorage.getItem(key),value);
});
