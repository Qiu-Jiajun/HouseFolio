const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
const origin = "http://127.0.0.1:46174";
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";

const fs = await import("node:fs/promises");
const assert = (test,msg) => {if(!test) throw Error(msg);};
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-card");
const before = await page.evaluate(()=>({rows:localStorage.getItem("housefolio:listings"),prefs:localStorage.getItem("housefolio:user-preferences")}));
assert(JSON.parse(before.rows).every(l=>l.id.startsWith("m1-")),"Use a dedicated M1 fixture");
const bookmarks = [];
for(const path of ["/viewing-log","/compare","/portfolio/m1-l16","/","/portfolio","/settings","/rent-map","/contract-review","/portfolio/new"]) {
  const expected = await page.evaluate(()=>{
    const rows=JSON.parse(localStorage.getItem("housefolio:listings")).filter(l=>l.id!=="m1-bookmark");
    const max=Math.max(...rows.map(l=>l.tagNo),JSON.parse(localStorage.getItem("housefolio:user-preferences")).tagCounter??0);
    rows.push({...rows[0],id:"m1-bookmark",tagNo:undefined,title:"书签验收"});
    localStorage.setItem("housefolio:listings",JSON.stringify(rows));
    return max+1;
  });
  await page.goto(origin+path);
  await page.waitForFunction(n=>JSON.parse(localStorage.getItem("housefolio:listings")).some(l=>l.id==="m1-bookmark" && l.tagNo===n),expected);
  await page.keyboard.press("Tab");
  assert(await page.evaluate(()=>document.activeElement?.getAttribute("href")==="#main-content"),"Tab skip "+path);
  await page.keyboard.press("Enter");
  assert(await page.evaluate(()=>document.activeElement?.id==="main-content" && document.querySelectorAll("main").length===1),"main focus "+path);
  bookmarks.push({path,tagNo:expected,mainFocused:true});
}
await page.evaluate(before=>{
  localStorage.setItem("housefolio:listings",before.rows);
  localStorage.setItem("housefolio:user-preferences",before.prefs);
},before);

await page.goto(origin+"/settings#search");
await page.waitForFunction(()=>document.body.innerText.includes("已分配 18 个 · 下一个 #129"));
assert(await page.evaluate(()=>document.querySelector("#search").open),"settings anchor");
await page.screenshot({path:dir+"/settings-search.png"});
await page.evaluate(()=>[...document.querySelectorAll("h2")].find(n=>n.textContent==="本机数据概览")?.scrollIntoView({block:"center"}));
await page.screenshot({path:dir+"/settings-summary.png"});

await page.goto(origin+"/portfolio/new");
await page.fill("#listing-title","M1 录入与删除验收");
await page.click('form button[type="submit"]');
await page.waitForFunction(()=>document.querySelector(".kt-toast")?.textContent==="已收藏 · 129 号");
await page.waitForFunction(()=>location.pathname.startsWith("/portfolio/listing-"));
const newId=await page.evaluate(()=>location.pathname.split("/").pop());
await page.screenshot({path:dir+"/intake-toast.png"});

await fs.writeFile(dir+"/bookmarks.json",JSON.stringify(bookmarks,null,2)+"\n");
console.log({bookmarks,newId});
