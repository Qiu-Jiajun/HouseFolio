const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
const origin = "http://127.0.0.1:46174";
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";

const fs = await import("node:fs/promises");
const assert=(value,msg)=>{if(!value)throw Error(msg);};
const results={};
const html=await (await fetch(origin+"/portfolio")).text();
assert(html.includes("hf-skeleton") && html.includes('aria-busy="true"'),"SSR loading");
results.loading="Production HTML has busy skeleton before hydration";
await page.cdp("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-card img.is-loaded");
await page.evaluate(()=>document.fonts.ready.then(()=>true));
results.cards=await page.evaluate(()=>{
  const cards=[...document.querySelectorAll(".kt-card")];
  const first=cards[0], image=first.querySelector(".kt-cover").getBoundingClientRect();
  const target=document.elementFromPoint(image.x+image.width/2,image.y+image.height/2)?.closest("a");
  const equal=cards.find(c=>c.querySelector(".kt-tag")?.textContent==="15");
  return {count:cards.length,fullCardHit:target?.getAttribute("href"),maxWarnings:Math.max(...cards.map(c=>c.querySelectorAll(".kt-veto>span").length)),
    more:cards.some(c=>c.querySelector(".kt-veto small")?.textContent.includes("另有")),
    maxTerms:Math.max(...cards.map(c=>c.querySelectorAll(".kt-terms li").length)),
    nested:cards.some(c=>c.querySelector("details,dialog,button")),scoreTitle:!!first.querySelector(".kt-facts [title]")?.title,
    equalCost:equal?.querySelector(".kt-cost")?.innerText, multi:first.querySelector(".kt-small")?.innerText,
    commuteTitle:first.querySelector(".kt-commute")?.title,commuteIcons:first.querySelectorAll(".kt-commute svg").length};
});
assert(results.cards.fullCardHit?.includes("/portfolio/m1-l16") && results.cards.maxWarnings===1 && results.cards.more && !results.cards.nested && results.cards.maxTerms===3 && results.cards.commuteIcons===0 && results.cards.scoreTitle && !results.cards.equalCost.includes("真实约"),"preservation matrix");
const perf=await page.evaluate(async()=>{
  const shifts=[],paints=[];
  const observers=[[shifts,"layout-shift"],[paints,"largest-contentful-paint"]].map(([arr,type])=>{
    const observer=new PerformanceObserver(list=>arr.push(...list.getEntries()));observer.observe({type,buffered:true});return observer;
  });
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  shifts.push(...observers[0].takeRecords());paints.push(...observers[1].takeRecords());
  observers.forEach(observer=>observer.disconnect());
  return {lcpMs:paints.at(-1)?.startTime,cls:shifts.filter(e=>!e.hadRecentInput).reduce((sum,e)=>sum+e.value,0)};
});
results.observedPerformance=perf;
await page.click('.kt-segments button:has-text("优先")');
await page.waitForFunction(()=>document.querySelectorAll(".kt-card").length===3);
await page.click('.kt-segments button:has-text("已排除")');
await page.waitForFunction(()=>document.querySelector(".kt-card .kt-decision")?.textContent==="已排除");
await page.screenshot({path:dir+"/portfolio-rejected.png"});
await page.goto(origin+"/viewing-log");
await page.waitForFunction(()=>document.body.innerText.includes("花家地北里"));
results.viewing={systemScore:await page.evaluate(()=>/参考评?分|系统评分/.test(document.querySelector("main").innerText)), userRatings:await page.evaluate(()=>/期待值/.test(document.querySelector("main").innerText)&&/看后评分/.test(document.querySelector("main").innerText))};
assert(!results.viewing.systemScore && results.viewing.userRatings,"viewing user ratings");
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-card");
await page.evaluate(()=>{
 const rows=JSON.parse(localStorage.getItem("housefolio:listings"));
 if(!rows.every(l=>l.id.startsWith("m1-")))throw Error("Use the M1 QA origin");
 rows.unshift({id:"m1-missing",title:"资料待补的测试房源",layout:"",district:"",addressHint:"",status:"draft",sourcePlatform:"manual",createdAt:"2027-01-01",tagNo:999});
 localStorage.setItem("housefolio:listings",JSON.stringify(rows));
 window.dispatchEvent(new Event("housefolio-updated"));
});
await page.waitForSelector('[data-listing-id="m1-missing"]');
results.missing=await page.evaluate(()=>document.querySelector('[data-listing-id="m1-missing"]').innerText);
assert(["位置待补充","租金待补充","面积待补充","户型待补充","通勤待补充","待补全"].every(word=>results.missing.includes(word)),"missing fields");
await page.screenshot({path:dir+"/portfolio-missing.png"});
await page.evaluate(()=>{
 const rows=JSON.parse(localStorage.getItem("housefolio:listings"));
 localStorage.setItem("housefolio:listings",JSON.stringify(rows.filter(l=>l.id!=="m1-missing")));
 window.dispatchEvent(new Event("housefolio-updated"));
});
await fs.writeFile(dir+"/card-checks.json",JSON.stringify(results,null,2)+"\n");
console.log(results);
