import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const store = load("@/lib/local-store/lease-handovers");
const { computeLeaseEndDate, subtractDaysFromDate, buildLeaseCalendarIcs } = load("@/lib/handover/lease-calendar");
const { saveLocalListing } = load("@/lib/local-store/listings");
const { deleteListingCompletely } = load("@/lib/local-store/listing-deletion");
const { getLocalHouseFolioDataSnapshot: snapshot, clearLocalHouseFolioData: clear } = load("@/lib/privacy/local-data");
const { parseHouseFolioLocalDataImportJson: parse, applyHouseFolioLocalDataImportPayload: apply } = load("@/lib/privacy/local-data-import");
const { buildFullHouseFolioArchiveBytes, parseFullHouseFolioArchive, applyFullHouseFolioArchive } = load("@/lib/privacy/full-archive");
const { createZipArchive } = load("@/lib/privacy/zip-archive");
const { encryptArchiveBytes, decryptArchiveBytes } = load("@/lib/sync/e2ee-crypto");
const photos = load("@/lib/storage/photos");
const key = store.LEASE_HANDOVERS_STORAGE_KEY;
const date = "2026-12-10T12:00:00.000Z";
const row = { listingId:"a", signedAt:date, leaseStartDate:"2027-01-31", leaseMonths:12,
  noticeDaysBeforeEnd:30, meters:{ water:"81", electricity:"256", gas:"38", recordedAt:date },
  keyInventory:"门禁卡 2 张", existingDefectsNote:"窗框裂痕", depositYuan:4500, evidencePhotoIds:["photo1"], updatedAt:date };

test.beforeEach(() => {
  const db = new Map();
  globalThis.window = Object.assign(new EventTarget(), {localStorage:{
    getItem:k=>db.get(k)??null, setItem:(k,v)=>db.set(k,v), removeItem:k=>db.delete(k),
  }});
});

test("lease calendar clamps before subtracting one day across February, leap years and short leases", () => {
  assert.equal(computeLeaseEndDate("2024-01-31",1),"2024-02-28");
  assert.equal(computeLeaseEndDate("2025-01-31",1),"2025-02-27");
  assert.equal(computeLeaseEndDate("2026-07-01",6),"2026-12-31");
  assert.equal(computeLeaseEndDate("2026-12-10",12),"2027-12-09");
  assert.equal(subtractDaysFromDate("2027-01-30",30),"2026-12-31");
  assert.throws(()=>computeLeaseEndDate("2026-02-29",1));
});

test("iCalendar folds UTF-8 at 75 octets, escapes text, uses stable UIDs and alarms", () => {
  const input={...row,listingTitle:"a,b;c\\d\n"+ "长标题".repeat(23),addressHint:"a\r\nb",tagLabel:"01"};
  const base=buildLeaseCalendarIcs(input);
  const ics=buildLeaseCalendarIcs({...input,rentDueDay:31});
  assert.equal(base.match(/BEGIN:VEVENT/g).length,3);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length,4);
  assert.equal(ics.match(/BEGIN:VALARM/g).length,4);
  assert.doesNotMatch(ics.replaceAll("\r\n",""),/[\r\n]/);
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line)<=75);
  const unfolded=ics.replaceAll("\r\n ","");
  assert.ok(unfolded.includes("a\\,b\\;c\\\\d\\n"));
  assert.ok(unfolded.includes("RRULE:FREQ=MONTHLY;COUNT=12;BYMONTHDAY=31,-1;BYSETPOS=1"));
  assert.ok(unfolded.includes("DTSTART;VALUE=DATE:20271231"));
  assert.deepEqual(base.match(/^UID:.+$/gm),ics.match(/^UID:.+$/gm).slice(0,3));
});

test("handover upsert requires a local listing and explicit deletion or listing deletion clears it", async t => {
  assert.throws(()=>store.saveLeaseHandover(row));
  saveLocalListing({id:"a",title:"test"});
  store.saveLeaseHandover(row);
  const saved=store.saveLeaseHandover({...row,evidencePhotoIds:["photo1","photo1"],depositYuan:0});
  assert.deepEqual(saved.evidencePhotoIds,["photo1"]);
  assert.equal(store.getLeaseHandovers().length,1);
  store.deleteLeaseHandover("a");
  assert.equal(store.getLeaseHandover("a"),null);
  store.saveLeaseHandover(row);
  t.mock.method(photos,"clearListingPhotos",async()=>{});
  await deleteListingCompletely("a");
  assert.equal(window.localStorage.getItem(key),null);
});

test("rejects invalid handover records on backup import", () => {
  for (const patch of [{leaseMonths:0},{leaseMonths:61},{rentDueDay:32},{noticeDaysBeforeEnd:91},
    {depositYuan:-1},{meters:{water:"8".repeat(41)}},{signedAt:"now"},{evidencePhotoIds:[""]},
    {evidencePhotoIds:Array.from({length:21},(_,i)=>String(i))},{existingDefectsNote:"x".repeat(501)},{leaseStartDate:"2026-02-30"}]) {
    assert.equal(parse(JSON.stringify({[key]:[{...row,...patch}]})).ok,false);
  }
});

test("schema 1 JSON, ZIP and encrypted ZIP round-trip, older empty and populated backups remain readable", async t => {
  t.mock.method(photos,"getAllPhotos",async()=>[]);
  t.mock.method(photos,"clearAllListingPhotos",async()=>{});
  const old=snapshot();
  old.items=old.items.filter(item=>item.key!==key);
  for (const legacy of [old,{...old,items:old.items.filter(item=>item.key!=="housefolio:listing-contract-reviews")}]) {
    const manifest={app:"HouseFolio",format:"housefolio-archive",archiveVersion:1,localData:legacy,photos:[]};
    const zip=createZipArchive([{name:"manifest.json",data:new TextEncoder().encode(JSON.stringify(manifest))}]);
    assert.deepEqual((await parseFullHouseFolioArchive(zip)).payload,{});
  }
  saveLocalListing({id:"a",title:"test"});
  const saved=store.saveLeaseHandover(row);
  const plain=snapshot(), bytes=await buildFullHouseFolioArchiveBytes();
  assert.equal(plain.schemaVersion,1);
  const previous=parse(JSON.stringify({...plain,items:plain.items.filter(item=>item.key!==key)}));
  assert.equal(previous.ok,true);assert.equal(key in previous.payload,false);
  const encrypted=await encryptArchiveBytes(bytes,"2345-6789");
  for(const restore of [()=>apply(parse(JSON.stringify(plain)).payload),
    async()=>applyFullHouseFolioArchive(await parseFullHouseFolioArchive(bytes)),
    async()=>applyFullHouseFolioArchive(await parseFullHouseFolioArchive(await decryptArchiveBytes(encrypted,"2345-6789")))]) {
    clear();assert.equal(store.getLeaseHandover("a"),null);
    await restore();assert.deepEqual(store.getLeaseHandover("a"),saved);
  }
});
