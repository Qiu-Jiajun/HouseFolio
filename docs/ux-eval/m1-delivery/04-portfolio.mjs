const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
const origin = "http://127.0.0.1:46174";
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";

const fs = await import("node:fs/promises");
const assert = (v, msg) => { if (!v) throw Error(msg); };
const resize = (width,height) => page.cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
const shot = async name => { await page.screenshot({path:dir+"/"+name+".png"}); };
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-card img.is-loaded");
await page.evaluate(()=>document.fonts.ready.then(()=>true));
const widths = [];
for(const [width,height] of [[1440,1000],[1024,900],[768,960],[390,844]]) {
  await resize(width,height);
  const size = await page.evaluate(()=>{
    const box = document.documentElement;
    const el = document.querySelector(".kt-card");
    const first = el.querySelector(".kt-tag");
    const wide = document.querySelector('[data-listing-id="m1-l128"] .kt-tag');
    const facts = el.querySelector(".kt-facts");
    const pick = el.querySelector(".kt-pick").getBoundingClientRect();
    return {viewport:window.innerWidth,scrollWidth:box.scrollWidth,clientWidth:box.clientWidth,columns:getComputedStyle(document.querySelector(".kt-grid")).gridTemplateColumns.split(" ").length,
      tag:first.offsetWidth,wide:wide.offsetWidth,pick:[pick.width,pick.height],facts:facts.innerText,
      factsSeparate:facts.getBoundingClientRect().bottom <= pick.top,rows:document.querySelectorAll(".kt-card").length,
      dock:getComputedStyle(document.querySelector(".kt-dock")).display !== "none",
      average:document.querySelector(".kt-info p").textContent};
  });
  assert(size.scrollWidth===size.clientWidth && size.viewport===width && size.columns===(width>=1280?3:width>=768?2:1),"viewport "+JSON.stringify(size));
  assert(size.tag===44 && size.wide===54 && size.pick.every(n=>n>=44) && size.factsSeparate,"card geometry");
  widths.push({width,height,...size}); await shot("portfolio-"+width);
}
await page.click('button[aria-haspopup="dialog"]:has-text("筛选")');
await page.waitForSelector("dialog[open]");
assert(await page.evaluate(()=>document.activeElement?.getAttribute("role")==="searchbox"),"filter autofocus");
await page.keyboard.press("Shift+Tab");
assert(await page.evaluate(()=>document.activeElement?.textContent.includes("查看结果")),"filter trap");
await shot("filter-390");
await page.keyboard.press("Escape");
assert(await page.evaluate(()=>document.activeElement?.textContent.includes("筛选")),"filter restore");
await page.click(".kt-search");
await page.fill('dialog input[role="searchbox"]',"#128");
await page.waitForSelector('dialog a[href="/portfolio/m1-l128"]');
await page.keyboard.press("Escape");
assert(await page.evaluate(()=>document.activeElement?.classList.contains("kt-search")),"palette restore");

for(const id of ["m1-l128","m1-l16","m1-l15","m1-l14"]) {
  await page.click('[data-listing-id="'+id+'"] .kt-pick');
  await page.waitForFunction(n=>document.querySelectorAll(".kt-tray-tags button").length===n,["m1-l128","m1-l16","m1-l15","m1-l14"].indexOf(id)+1);
  if(id==="m1-l16") {
    await page.keyboard.press("Tab");
    assert(await page.evaluate(()=>!document.activeElement?.closest(".kt-tray")),"nonmodal Tab");
  }
}
await page.evaluate(()=>window.scrollTo(0,0));
const tray = await page.evaluate(()=>{
  const tray=document.querySelector(".kt-tray");
  const boxes=[...tray.children].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
  const strip = tray.querySelector(".kt-tray-tags").getBoundingClientRect();
  const buttons = [...tray.querySelectorAll(".kt-tray-tags button")];
  const exposed = buttons.map(button => {
    const box = button.getBoundingClientRect();
    return Math.max(0, Math.min(box.right, strip.right) - Math.max(box.left, strip.left));
  });
  return {boxes,exposed,scroll:tray.scrollWidth,width:tray.clientWidth,pageWidth:document.documentElement.scrollWidth,dock:getComputedStyle(document.querySelector(".kt-dock")).display,
    picks:new URL(location.href).searchParams.getAll("pick"),clear:tray.querySelector(".kt-tray-clear").innerText,disabled:document.querySelectorAll(".kt-pick input:disabled").length,
    selected:[...tray.querySelectorAll(".kt-tag")].map(e=>e.textContent),mainButton:tray.querySelector(".kt-tray-go").innerText};
});
assert(tray.scroll===tray.width && tray.pageWidth===widths[3].clientWidth && tray.dock==="none" && tray.disabled>0 && tray.clear==="清空" && tray.picks.length===4 && tray.selected.includes("128"),"full tray "+JSON.stringify(tray));
assert(tray.boxes.every(b=> Math.abs((b.y+b.h/2)-(tray.boxes[0].y+tray.boxes[0].h/2))<1) && tray.boxes.slice(2).every(b=>b.h>=44 && b.w>=44),"tray alignment");
assert(tray.exposed.join(",") === "44,44,0,0", "two fully visible tag buttons");
await shot("portfolio-390-tray-four");
await page.focus('.kt-tray-tags button[data-id="m1-l16"]');
await page.keyboard.press("Tab");
await page.waitForFunction(() => {
  const group = document.querySelector(".kt-tray-tags");
  const focused = document.activeElement;
  if (focused?.dataset.id !== "m1-l15") return false;
  const button = focused.getBoundingClientRect(), strip = group.getBoundingClientRect();
  return button.left >= strip.left - 1 && button.right <= strip.right + 1;
});
await page.click('.kt-tray-tags button[data-id="m1-l128"]');
await page.waitForFunction(()=>document.querySelectorAll(".kt-tray-tags button").length===3);
await page.click(".kt-tray-clear");
await page.waitForSelector(".kt-dock",{state:"visible"});
await page.click('button[aria-label="列表"]');
await page.waitForSelector(".kt-table");
await page.reload();
await page.waitForSelector(".kt-table");
const rowHeight = await page.evaluate(()=>document.querySelector(".kt-table tbody tr").getBoundingClientRect().height);
assert(rowHeight>=56 && rowHeight<=64,"table height");
await resize(1440,1000); await shot("portfolio-list-1440");
await page.click("#kt-cards-view");
await page.waitForSelector(".kt-card");
await page.click(".kt-card-link >> nth=0");
await page.waitForURL(origin+"/portfolio/m1-l16");
await fs.writeFile(dir+"/portfolio-metrics.json",JSON.stringify({widths,tray,rowHeight},null,2)+"\n","utf8");
console.log({widths:widths.map(x=>[x.width,x.scrollWidth,x.columns]),tray,rowHeight});
