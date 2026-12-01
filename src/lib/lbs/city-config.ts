export type CityConfig = {
  code: string;
  name: string;
  center: [number, number];
  gridRefLatitude: number;
  districts: string[];
};

function city(code: string, name: string, center: [number, number], districts: string): CityConfig {
  return { code, name, center, gridRefLatitude: center[1], districts: districts.split(" ") };
}

export const CITY_CONFIGS: readonly CityConfig[] = [
  city("010", "北京", [116.3974, 39.9093], "朝阳区 海淀区 西城区 东城区 丰台区 昌平区 通州区 大兴区 顺义区 石景山区 房山区 门头沟区 密云区 怀柔区 平谷区 延庆区 亦庄"),
  city("021", "上海", [121.4737, 31.2304], "浦东新区 徐汇区 静安区 黄浦区 长宁区 普陀区 虹口区 杨浦区 闵行区 宝山区 嘉定区 金山区 松江区 青浦区 奉贤区 崇明区"),
  city("0755", "深圳", [114.0579, 22.5431], "南山区 福田区 罗湖区 盐田区 宝安区 龙岗区 龙华区 坪山区 光明区 大鹏新区"),
  city("020", "广州", [113.2644, 23.1291], "越秀区 海珠区 荔湾区 天河区 白云区 黄埔区 番禺区 花都区 南沙区 增城区 从化区"),
  city("0571", "杭州", [120.1551, 30.2741], "上城区 拱墅区 西湖区 滨江区 萧山区 余杭区 临平区 钱塘区 富阳区 临安区"),
  city("028", "成都", [104.0665, 30.5723], "锦江区 青羊区 金牛区 武侯区 成华区 龙泉驿区 青白江区 新都区 温江区 双流区 郫都区 新津区 高新区 天府新区"),
  city("025", "南京", [118.7969, 32.0603], "玄武区 秦淮区 建邺区 鼓楼区 浦口区 栖霞区 雨花台区 江宁区 六合区 溧水区 高淳区"),
  city("027", "武汉", [114.3054, 30.5931], "江岸区 江汉区 硚口区 汉阳区 武昌区 青山区 洪山区 东西湖区 汉南区 蔡甸区 江夏区 黄陂区 新洲区"),
  city("0512", "苏州", [120.5853, 31.2989], "姑苏区 虎丘区 吴中区 相城区 吴江区 苏州工业园区"),
  city("029", "西安", [108.9398, 34.3416], "新城区 碑林区 莲湖区 灞桥区 未央区 雁塔区 阎良区 临潼区 长安区 高陵区 鄠邑区"),
  city("023", "重庆", [106.5516, 29.5630], "渝中区 江北区 南岸区 九龙坡区 沙坪坝区 大渡口区 渝北区 巴南区 北碚区 两江新区 万州区 涪陵区 永川区 江津区 璧山区 合川区"),
  city("022", "天津", [117.2000, 39.0842], "和平区 河东区 河西区 南开区 河北区 红桥区 东丽区 西青区 津南区 北辰区 武清区 宝坻区 滨海新区 宁河区 静海区 蓟州区"),
];

export const DEFAULT_CITY_CODE = CITY_CONFIGS[0].code;

export function findCityConfig(codeOrName?: string) {
  const value = codeOrName?.trim().replace(/市$/, "");
  return CITY_CONFIGS.find(city => city.code === value || city.name === value);
}

export function getCityConfig(codeOrName?: string) {
  return findCityConfig(codeOrName) ?? CITY_CONFIGS[0];
}

export function resolveCityCode(city: unknown = DEFAULT_CITY_CODE) {
  return typeof city === "string" ? findCityConfig(city)?.code : undefined;
}
