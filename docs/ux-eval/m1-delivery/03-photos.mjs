const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
const origin = "http://127.0.0.1:46174";
const dir = "E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery";
const { readFile } = await import("node:fs/promises");
const photo = (await readFile(dir + "/../specimen-v3/assets/room.jpg")).toString("base64");
for (const id of ["m1-l16","m1-l15","m1-l14"]) {
  await page.goto(origin+"/portfolio/"+id);
  await page.waitForSelector('input[accept="image/*"]',{state:"attached"});
  await page.evaluate(base64 => {
    const input=document.querySelector('input[accept="image/*"]');
    const transfer=new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],"room.jpg",{type:"image/jpeg"}));
    input.files=transfer.files;
    input.dispatchEvent(new Event("change",{bubbles:true}));
  },photo);
  await page.waitForSelector('img[src^="blob:"]',{state:"attached"});
}
await page.goto(origin+"/portfolio");
await page.waitForSelector(".kt-card .is-loaded");
console.log(await page.evaluate(()=>({cards:document.querySelectorAll(".kt-card").length,first:document.querySelector(".kt-card")?.innerText})));
