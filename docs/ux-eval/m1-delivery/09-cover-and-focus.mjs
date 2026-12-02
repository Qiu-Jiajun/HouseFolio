const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
const fs = await import("node:fs/promises");
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";
const origin = "http://127.0.0.1:46174";
const assert = (value, message) => { if (!value) throw Error(message); };
await page.cdp("Emulation.setDeviceMetricsOverride", {width:390,height:844,deviceScaleFactor:1,mobile:false});
const {identifier} = await page.cdp("Page.addScriptToEvaluateOnNewDocument", {source: `
  window.coverSizes = {};
  const observer = new MutationObserver(() => {
    const cover = document.querySelector('[data-listing-id="m1-l16"] .kt-cover');
    if (!cover) return;
    const state = cover.querySelector("img.is-loaded") ? "photo" : "placeholder";
    if (!window.coverSizes[state]) {
      const {width, height} = cover.getBoundingClientRect();
      window.coverSizes[state] = {width, height};
    }
    if (state === "photo") observer.disconnect();
  });
  observer.observe(document, {childList:true, subtree:true, attributes:true, attributeFilter:["class"]});
`});
let covers;
try {
  await page.goto(origin+"/portfolio");
  await page.waitForFunction(() => window.coverSizes.photo);
  covers = await page.evaluate(() => window.coverSizes);
  assert(covers.placeholder && covers.photo.width > 0 && covers.photo.height === covers.placeholder.height && covers.photo.width === covers.placeholder.width, "Cover changed size");
} finally {
  await page.cdp("Page.removeScriptToEvaluateOnNewDocument", {identifier});
}
await page.click(".kt-search");
await page.waitForSelector("dialog[open]");
const ends = await page.evaluate(() => {
  const all = [...document.querySelector("dialog[open]").querySelectorAll('a[href],button:not(:disabled),input:not(:disabled)')].filter(el => el.getClientRects().length);
  all[0].focus();
  return {first:all[0].outerHTML,last:all.at(-1).outerHTML};
});
await page.keyboard.press("Shift+Tab");
assert(await page.evaluate(() => document.activeElement.outerHTML) === ends.last, "Palette backward wrap");
await page.keyboard.press("Tab");
assert(await page.evaluate(() => document.activeElement.outerHTML) === ends.first, "Palette forward wrap");
await page.keyboard.press("Escape");
assert(await page.evaluate(() => document.activeElement.classList.contains("kt-search")), "Palette restore");
await page.goto(origin+"/portfolio/m1-l16");
await page.waitForSelector("#detail-score");
await page.evaluate(() => document.querySelector("#detail-score").scrollIntoView({block:"center"}));
assert(await page.evaluate(() => /参考评?分/.test(document.querySelector("#detail-score").innerText)), "Detail score explanation");
await page.screenshot({path:dir+"/detail-score.png"});
await page.goto(origin+"/portfolio?view=list");
await page.waitForSelector(".kt-table");
const list = await page.evaluate(() => {
  const table = document.querySelector(".kt-table-scroll");
  return {scrollWidth:document.documentElement.scrollWidth, clientWidth:document.documentElement.clientWidth,
    tableScrollWidth:table.scrollWidth, tableClientWidth:table.clientWidth};
});
assert(list.scrollWidth === list.clientWidth && list.tableScrollWidth > list.tableClientWidth, "Mobile table containment");
await fs.writeFile(dir+"/mobile-checks.json", JSON.stringify({covers,list,paletteFocus:"wrapped in both directions and restored"},null,2)+"\n");
console.log({covers,list});
