const page = (await taskSpace("HouseFolio M1 金丝雀验收")).page("p1");
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";
await page.cdp("Emulation.setDeviceMetricsOverride", {width:390,height:844,deviceScaleFactor:1,mobile:false});
await page.goto("http://127.0.0.1:46174/portfolio");
await page.waitForSelector(".kt-cover img.is-loaded");
await page.evaluate(() => document.querySelector(".kt-card").scrollIntoView({block:"center"}));
const card = await page.evaluate(() => {
  const card = document.querySelector(".kt-card");
  const facts = card.querySelector(".kt-facts").getBoundingClientRect();
  const footer = card.querySelector(".kt-card-foot").getBoundingClientRect();
  const pick = card.querySelector(".kt-pick").getBoundingClientRect();
  return {facts:card.querySelector(".kt-facts").innerText, factsBottom:facts.bottom, ratingTop:footer.top,
    pickBottom:pick.bottom, dockTop:document.querySelector(".kt-dock").getBoundingClientRect().top,
    sortOptions:[...document.querySelector(".kt-sort select").options].map(o=>o.text)};
});
if (card.factsBottom > card.ratingTop || card.pickBottom > card.dockTop || card.sortOptions.length !== 5) throw Error(JSON.stringify(card));
await page.screenshot({path:dir+"/portfolio-390-card-facts.png"});
console.log(card);
