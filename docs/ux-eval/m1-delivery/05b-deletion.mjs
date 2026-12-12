const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
const origin = "http://127.0.0.1:46174";
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";

const fs = await import("node:fs/promises");
const assert = (test,msg) => {if(!test) throw Error(msg);};
const newId = await page.evaluate(()=>JSON.parse(localStorage.getItem("housefolio:listings")).find(l=>l.title==="M1 录入与删除验收" && l.id.startsWith("listing-"))?.id);
assert(newId,"QA intake record missing");
await page.goto(origin+"/portfolio?view=list&pick="+newId+"&pick=m1-l16");
await page.waitForSelector(".kt-table");
await page.click('.kt-table a:has-text("M1 录入与删除验收")');
await page.waitForSelector("details.hf-panel > summary");
await page.click('summary:text-is("更多")');
await page.click('details.hf-panel[open] > button.hf-button-danger');
await page.waitForSelector("dialog[open]");
assert(await page.evaluate(()=>document.activeElement?.textContent==="取消"),"delete initial focus");
await page.keyboard.press("Tab");await page.keyboard.press("Tab");
assert(await page.evaluate(()=>document.activeElement?.textContent==="先导出备份"),"delete trap");
await page.keyboard.press("Escape");
assert(await page.evaluate(()=>document.activeElement?.closest("details")?.querySelector("summary")?.textContent==="更多"),"delete restore");
await page.click('details.hf-panel[open] > button.hf-button-danger');
await page.evaluate(()=>{
  const regular=IDBFactory.prototype.open;
  IDBFactory.prototype.open=function(name,...rest) {
    if(name!=="housefolio-photo-storage") return regular.call(this,name,...rest);
    IDBFactory.prototype.open=regular;
    const request={error:new Error("M1 simulated storage failure")};
    setTimeout(()=>request.onerror?.(),1500);
    return request;
  };
});
await page.click('dialog button:text-is("彻底删除")');
await page.waitForSelector('dialog button[aria-busy="true"]');
await page.screenshot({path:dir+"/delete-pending.png"});
await page.waitForSelector('dialog [role="alert"]');
assert(await page.evaluate(id=>JSON.parse(localStorage.getItem("housefolio:listings")).some(item=>item.id===id),newId),"failed deletion retains listing");
assert(await page.evaluate(()=>!document.querySelector('dialog button[aria-busy]').disabled),"retry enabled");
await page.screenshot({path:dir+"/delete-error.png"});
await page.click('dialog button:text-is("彻底删除")');
await page.waitForFunction(()=>location.pathname==="/portfolio" && new URL(location.href).searchParams.getAll("pick").join()==="m1-l16");
assert(await page.evaluate(()=>new URL(location.href).searchParams.get("view")==="list"),"delete preserves view");

assert(await page.evaluate(id=>!JSON.parse(localStorage.getItem("housefolio:listings")).some(item=>item.id===id),newId),"retry removes listing");
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-card");
await page.click('button[aria-haspopup="dialog"]:has-text("筛选")');
await page.fill('dialog [role="searchbox"]',"绝无此套");
await page.click(".kt-filter-actions .hf-button-primary");
await page.waitForSelector(".kt-empty");
await page.screenshot({path:dir+"/filter-empty.png"});
await page.click(".kt-empty button");
await page.waitForSelector(".kt-card");
await page.cdp("Emulation.setEmulatedVisionDeficiency",{type:"deuteranopia"});
await page.screenshot({path:dir+"/portfolio-color-vision.png"});
await page.cdp("Emulation.setEmulatedVisionDeficiency",{type:"none"});

const injected = await page.cdp("Page.addScriptToEvaluateOnNewDocument",{source:`
const read = Storage.prototype.getItem;
Storage.prototype.getItem = function(key) {
 if (key === 'housefolio:listings' && !window.allowM1Read) throw Error('M1 simulated read failure');
 return read.call(this,key);
};
`});
assert(await page.evaluate(id=>!JSON.parse(localStorage.getItem("housefolio:listings")).some(item=>item.id===id),newId),"retry removes listing");
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-workbench [role=alert]");
await page.screenshot({path:dir+"/portfolio-load-error.png"});
await page.evaluate(()=>{window.allowM1Read=true;});
await page.click('button:text-is("重新读取")');
await page.waitForSelector(".kt-card");
await page.cdp("Page.removeScriptToEvaluateOnNewDocument",{identifier:injected.identifier});

await fs.writeFile(dir+"/flows.json",JSON.stringify({settings:"18 / #129",savedTag:"129",deleteFailure:"injected before cascade; alert in dialog",deleteRetry:"preserved list and m1-l16",loadRetry:"passed",paletteAndFilter:"04-portfolio.mjs"},null,2)+"\n");
console.log({savedTag:129, deleteRetry:true, loadRetry:true});
