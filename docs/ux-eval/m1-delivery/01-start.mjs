const task = await taskSpace("HouseFolio M1 金丝雀验收");
const page = task.page("p1");
await page.goto("http://127.0.0.1:46174/portfolio");
console.log({ space: task.spaceId, page: page.label });
await page.waitForSelector(".kt-empty");
await page.screenshot({path:"E:/Projects/housefolio/.worktrees/keytag-ui/docs/ux-eval/m1-delivery/portfolio-empty.png"});
console.log(await page.snapshot());
