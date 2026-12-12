import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, {alias: {"@": fileURLToPath(new URL("../src", import.meta.url))}});
const manifest = load("@/app/manifest").default;
const { buildQuickTempListing } = load("@/lib/intake/clone-listing");
const { saveLocalListing, loadLocalListings } = load("../src/lib/local-store/listings");
const { saveListingViewingRecord, getListingViewingRecord } = load("../src/lib/local-store/listing-viewing-records");
const { batchListingNotifications } = load("../src/lib/local-store/change-events");

test("PWA manifest exposes installed GET share target and both local icons", () => {
  const data = manifest();
  assert.deepEqual(data.share_target,{action:"/share-target",method:"GET",params:{title:"title",text:"text",url:"url"}});
  assert.deepEqual(data.icons.map(i=>i.src),["/brand/keytag.svg","/favicon.ico"]);
  assert.equal(data.start_url,"/portfolio");
  assert.equal(data.display,"standalone");
});

test("quick tags preserve their source, isolate viewing data and notify once with today's appointment", async () => {
  const rows = new Map();
  globalThis.window = Object.assign(new EventTarget(), {localStorage:{
    getItem:k=>rows.get(k)??null, setItem:(k,v)=>rows.set(k,String(v)), removeItem:k=>rows.delete(k)}});
  const source = saveLocalListing({...buildQuickTempListing({community:"清河家园",rent:6000,area:82,floorInfo:"3楼"}),
    isDemo:true, sourceUrl:"https://example.com/old",utilityType:"civil"});
  saveListingViewingRecord({listingId:source.id,verbalPromises:"old-promise",contactName:"old-contact"});
  await Promise.resolve();
  const events = [];
  window.addEventListener("housefolio-updated",()=>events.push(loadLocalListings().length));
  const fresh = batchListingNotifications(()=>{
    const saved = saveLocalListing(buildQuickTempListing({cloneFrom:source,rent:4200}));
    saveListingViewingRecord({listingId:saved.id,plannedViewingAt:"2026-12-09T10:20"});
    return saved;
  });
  await Promise.resolve();
  assert.deepEqual(events,[2]);
  assert.equal(fresh.tagNo,source.tagNo+1);
  assert.notEqual(fresh.id,source.id);
  assert.equal(fresh.rent,4200);
  assert.equal(fresh.utilityType,"civil");
  for (const key of ["sourceUrl","isDemo","floorInfo","area"]) assert.equal(fresh[key],undefined,key);
  assert.equal(getListingViewingRecord(fresh.id).verbalPromises,undefined);
  assert.equal(getListingViewingRecord(fresh.id).contactName,undefined);
  assert.equal(getListingViewingRecord(source.id).verbalPromises,"old-promise");
  assert.deepEqual(loadLocalListings().find(l=>l.id===source.id),JSON.parse(JSON.stringify(source)));
});
