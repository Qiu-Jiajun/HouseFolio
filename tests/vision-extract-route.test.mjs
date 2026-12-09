import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, {alias: {"@": fileURLToPath(new URL("../src", import.meta.url))}});
const { POST } = load("@/app/api/ai/vision-extract/route");
const { getVisionAiConfig } = load("@/lib/ai/vision-config");
const { clampMaskRect, visionImageSizePlan, validateVisionImageFile, estimateDataUrlBytes } = load("@/lib/vision/image-prepare");
const image = "data:image/jpeg;base64,YQ==";
const listing = {mode:"listing", images:[image]};
let seq = 0;
function post(body, type = "application/json") {
  return POST(new Request("http://local.test", {method:"POST", headers:{"content-type":type, "x-real-ip":"192.0.2."+ ++seq},
    body: typeof body === "string" ? body : JSON.stringify(body)}));
}
test("vision rejects invalid content types, byte limits, unexpected keys and malformed images", async () => {
  const bad = [null, "{", {...listing, cityCode:"invalid"}, {...listing, apiKey:"fixture"}, {...listing, verbalPromises:[]},
    {...listing, mode:"contract", cityCode:"010"}, {...listing, images:Array(4).fill(image)}, {mode:"contract",images:Array(5).fill(image)},
    ...[[], ["https://example.com/a.jpg"], ["data:image/gif;base64,YQ=="], ["data:image/png;base64,A==="],
      ["data:image/webp;base64,"+Buffer.alloc(2*1024**2+1).toString("base64")]].map(images => ({...listing,images}))];
  for (const [body, type, expected] of [[listing,"text/plain",415], ["房".repeat(2*1024**2+1),"application/json",413],
    ...bad.map(body => [body, "application/json",400])]) {
    const r = await post(body,type);
    assert.equal(r.status,expected);
    assert.equal(r.headers.get("cache-control"),"no-store");
  }
});
test("vision configuration and both deterministic mock modes",async () => {
  delete process.env.VISION_AI_PROVIDER;
  assert.equal((await post(listing)).status,503);
  process.env.VISION_AI_PROVIDER="openai-compatible";
  process.env.VISION_AI_API_KEY="fixture";
  process.env.VISION_AI_BASE_URL="http://example.com";
  assert.equal(getVisionAiConfig(),null);
  process.env.VISION_AI_PROVIDER="mock";
  for (const mode of ["contract","listing"]) {
    const r = await post({...listing,mode});
    assert.equal(r.status,200);
    assert.equal(r.headers.get("X-HouseFolio-AI"),"mock");
    assert.equal(r.headers.get("cache-control"),"no-store");
    const data = await r.json();
    assert.equal(data.imageCount,1);
    if (mode === "contract") assert.match(data.extractedText,/违约金/);
    else assert.equal(data.fields.communityQuery,"望京西园");
  }
});
test("vision filters upstream output and never forwards provider failures",async t => {
  process.env.VISION_AI_PROVIDER="openai-compatible";
  process.env.VISION_AI_API_KEY="fixture-secret";
  process.env.VISION_AI_BASE_URL="http://127.0.0.1/v1/";
  const pii = "微信：demo_contact 138-0013-8000 110101199003070123 5号楼1201室";
  let output;
  t.mock.method(globalThis,"fetch", async (url,init) => {
    assert.equal(url,"http://127.0.0.1/v1/chat/completions");
    assert.deepEqual(JSON.parse(init.body).messages[1].content[1],{type:"image_url",image_url:{url:image}});
    return Response.json({choices:[{message:{content:output}}]});
  });
  for (const mode of ["listing","contract"]) {
    output = mode === "listing" ? "```json\n"+JSON.stringify({fields:{area:54, rent:6200, district:pii, phone:pii,rawResponse:"raw-secret"},ocrSummary:pii+"。".repeat(600)})+"\n```"
      : pii+"\n"+"租金按月支付。".repeat(5000);
    const r = await post({...listing,mode});
    assert.equal(r.headers.get("X-HouseFolio-AI"),"vision");
    const data = await r.json();
    assert.doesNotMatch(JSON.stringify(data),/demo_contact|0013|19900307|1201|raw-secret|rawResponse|phone|fixture-secret/);
    if (mode === "listing") { assert.deepEqual(data.fields,{rent:6200,area:54}); assert.equal(data.ocrSummary.length,500); }
    else { assert.equal(data.truncated,true); assert.equal(data.extractedText.length,24000); }
  }
  output = "fixture-secret oops";
  const failed = await post(listing);
  assert.equal(failed.status,502);
  assert.doesNotMatch(await failed.text(),/fixture-secret/);
});
test("image planning, normalized reverse drag, tiny gesture and HEIC rejection", () => {
  assert.deepEqual(visionImageSizePlan(3000,6000),{width:800,height:1600});
  assert.deepEqual(visionImageSizePlan(480,640),{width:480,height:640});
  assert.equal(clampMaskRect({x:0,y:0,width:.005,height:1}),null);
  assert.deepEqual(clampMaskRect({x:.5,y:.5,width:-1,height:1}),{x:0,y:.5,width:.5,height:.5});
  assert.equal(estimateDataUrlBytes(image),1);
  assert.equal(validateVisionImageFile({name:"photo.HEIC",type:"image/jpeg"}),false);
  assert.equal(validateVisionImageFile({name:"a.webp",type:"image/webp"}),true);
});
