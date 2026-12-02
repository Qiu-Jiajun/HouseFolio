const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
const origin = "http://127.0.0.1:46174";
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";

const { readFile } = await import("node:fs/promises");
const { runInNewContext } = await import("node:vm");
const box = {window:{}};
runInNewContext(await readFile(dir + "/../specimen-v3/data.js","utf8"),box);
const fixture = box.window.HF;
const rows = fixture.listings.map(({id,title,tagNo,district,addressHint,rent,area,layout,status,sourcePlatform,rentalType,paymentCycle,utilityType,propertyFeeMonthly,serviceFeeMonthly,hasElevator,orientation,ownershipType,commuteMinutes,createdAt}) =>
  ({id:"m1-"+id,title,tagNo,district,addressHint,rent,area,layout,status,sourcePlatform,rentalType,paymentCycle,utilityType,propertyFeeMonthly,serviceFeeMonthly,hasElevator,orientation,ownershipType,commuteMinutes,createdAt,isDemo:true}));
const records = fixture.listings.map(l => ({listingId:"m1-"+l.id, expectedRating:l.expectationRating, overallRating:l.overallRating, viewedAt:l.viewedAt, plannedViewingAt:l.plannedAt, updatedAt:l.createdAt}));
const commutes = fixture.listings.flatMap(l => (l.anchors ?? []).map(([name,durationMinutes],i) => ({id:l.id+i,listingId:"m1-"+l.id,anchorId:"qa"+i,anchorName:name,durationMinutes,calculatedAt:"2026-12-01T09:00:00Z",mode:"transit",provider:"mock",isMock:true})));
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-empty");
await page.evaluate(({rows,records,commutes,prefs})=>{
  if (location.origin !== "http://127.0.0.1:46174" || JSON.parse(localStorage.getItem("housefolio:listings") ?? "[]").length) throw Error("Fixture needs an empty QA origin");
  for (const [key,value] of Object.entries({listings:rows,"listing-viewing-records":records,"user-preferences":prefs,"commute-results":commutes,"work-locations":[{id:"qa0",name:"公司",address:"办公区"},{id:"qa1",name:"学校",address:"教学区"}]})) localStorage.setItem("housefolio:"+key,JSON.stringify(value));
}, {rows,records,commutes,prefs:fixture.prefs});
console.log("Fixture prepared.");
