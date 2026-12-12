import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url, { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } });
const core = load("@/lib/core");

const baseline = [
  ["010","北京",[116.3974,39.9093],"朝阳区 海淀区 西城区 东城区 丰台区 昌平区 通州区 大兴区 顺义区 石景山区 房山区 门头沟区 密云区 怀柔区 平谷区 延庆区 亦庄"],
  ["021","上海",[121.4737,31.2304],"浦东新区 徐汇区 静安区 黄浦区 长宁区 普陀区 虹口区 杨浦区 闵行区 宝山区 嘉定区 金山区 松江区 青浦区 奉贤区 崇明区"],
  ["0755","深圳",[114.0579,22.5431],"南山区 福田区 罗湖区 盐田区 宝安区 龙岗区 龙华区 坪山区 光明区 大鹏新区"],
  ["020","广州",[113.2644,23.1291],"越秀区 海珠区 荔湾区 天河区 白云区 黄埔区 番禺区 花都区 南沙区 增城区 从化区"],
  ["0571","杭州",[120.1551,30.2741],"上城区 拱墅区 西湖区 滨江区 萧山区 余杭区 临平区 钱塘区 富阳区 临安区"],
  ["028","成都",[104.0665,30.5723],"锦江区 青羊区 金牛区 武侯区 成华区 龙泉驿区 青白江区 新都区 温江区 双流区 郫都区 新津区 高新区 天府新区"],
  ["025","南京",[118.7969,32.0603],"玄武区 秦淮区 建邺区 鼓楼区 浦口区 栖霞区 雨花台区 江宁区 六合区 溧水区 高淳区"],
  ["027","武汉",[114.3054,30.5931],"江岸区 江汉区 硚口区 汉阳区 武昌区 青山区 洪山区 东西湖区 汉南区 蔡甸区 江夏区 黄陂区 新洲区"],
  ["0512","苏州",[120.5853,31.2989],"姑苏区 虎丘区 吴中区 相城区 吴江区 苏州工业园区"],
  ["029","西安",[108.9398,34.3416],"新城区 碑林区 莲湖区 灞桥区 未央区 雁塔区 阎良区 临潼区 长安区 高陵区 鄠邑区"],
  ["023","重庆",[106.5516,29.563],"渝中区 江北区 南岸区 九龙坡区 沙坪坝区 大渡口区 渝北区 巴南区 北碚区 两江新区 万州区 涪陵区 永川区 江津区 璧山区 合川区"],
  ["022","天津",[117.2,39.0842],"和平区 河东区 河西区 南开区 河北区 红桥区 东丽区 西青区 津南区 北辰区 武清区 宝坻区 滨海新区 宁河区 静海区 蓟州区"],
];

test("city packs preserve the original map order, coordinates and every district", () => {
  const { CITY_CONFIGS, DEFAULT_CITY_CODE } = load("@/lib/lbs/city-config");
  assert.equal(DEFAULT_CITY_CODE, "010");
  const original = baseline.map(([code, name, center, names]) => ({
    code, name, center, districts: names.split(" "), gridRefLatitude: center[1],
  }));
  assert.deepEqual(CITY_CONFIGS.slice(0, baseline.length), original);
  assert.equal(core.getCityPack(), core.CITY_PACKS[0]);
  assert.equal(core.findCityPack("未收录"), undefined);
  for (const city of original) {
    const pack = core.findCityPack(city.name + "市");
    assert.equal(pack, core.getCityPack(city.code));
    assert.equal(pack.policy.heatingSeason.centralHeating, ["010", "022", "029"].includes(city.code));
  }
});

test("every city file is registered exactly once and passes content checks", () => {
  const dir = new URL("../src/data/packs/cities/", import.meta.url);
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));
  assert.equal(files.length, core.CITY_PACKS.length);
  assert.equal(new Set(core.CITY_PACKS.map(p => p.code)).size, files.length);
  for (const file of files) {
    const pack = core.validateCityPack(JSON.parse(fs.readFileSync(new URL(file, dir), "utf8")));
    assert.equal(file.split("-")[0], pack.code);
    assert.deepEqual(pack, core.findCityPack(pack.code));
    load("@/lib/packs/compliance-guard").assertPackCompliance(pack, { checkLegalWording: true });
  }
});

test("reject malformed geography, dates, identifying details and external instructions at any depth", () => {
  const pack = core.getCityPack();
  for (const change of [{ packVersion: 2 }, { districts: [] }, { center: [69, 39] }, { center: [116, 57] },
    { center: ["116", 39] }, { policy: { ...pack.policy, lastVerifiedAt: "2026-02-31" } }]) {
    assert.throws(() => core.validateCityPack({ ...pack, ...change }));
  }
  for (const value of ["138" + "0".repeat(8), "1".repeat(17) + "X", "a@" + "example.invalid",
    "微" + "信号：sample", "1号楼" + "2单元" + "3室", "cra" + "wler", "query" + "Selector",
    ".sample-card", "小" + "红书", "保证" + "胜诉", "sk-" + "dummy"]) {
    assert.throws(() => core.validateCityPack({ ...pack, policy: { ...pack.policy, pitfalls: [value, "居住提示"] } }));
  }
});
