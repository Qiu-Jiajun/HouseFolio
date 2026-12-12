import { CITY_CONFIGS, getCityConfig } from "@/lib/lbs/city-config";
import { listingRentalFieldValidators, type ListingRentalFields, type ListingSourcePlatform } from "@/types/listing";
import type { IntakeCoreField, ListingIntakeDraft, LocalIntakeParseResult } from "@/types/listing-intake";
import { extractWebUrls, redactIntakeText } from "./redact-intake-text";

const platforms: [ListingSourcePlatform, RegExp][] = [
  ["beike", /贝壳|(?:^|\.)ke\.com$/i], ["lianjia", /链家|lianjia/i], ["xiaohongshu", /小红书|xiaohongshu|xhslink|xhs\.cn/i],
  ["ziroom", /自如|ziroom/i], ["xiangyu", /相寓|xiangyu/i], ["boyu", /泊寓|portapartment/i], ["guanyu", /冠寓|iguanyu/i], ["mofang", /魔方公寓/],
  ["58", /58同城|58\.com/i], ["anjuke", /安居客|anjuke/i], ["woaiwojia", /我爱我家|5i5j/i],
  ["douban", /豆瓣|douban/i], ["xianyu", /闲鱼|goofish|m\.tb\.cn/i], ["fangtianxia", /房天下|fang\.com/i],
  ["landlord_direct", /房东直租|业主直租/], ["local_agency_store", /(?<![免无0])中介(?!费)|经纪人/], ["wechat_moments", /微信|朋友圈/],
];
const allDistricts = CITY_CONFIGS.flatMap(city => city.districts).sort((a, b) => b.length - a.length);
const cityNames = new RegExp(CITY_CONFIGS.map(city => city.name + "市?").join("|"), "g");
function districtFromText(text: string, cityCode?: string) {
  const city = CITY_CONFIGS.find(city => text.includes(city.name + "市")) ?? getCityConfig(cityCode);
  const exact = allDistricts.find(name => text.includes(name));
  const shortName = (name: string) => name.replace(name.length > 3 ? /新区$|区$/ : /区$/, "");
  const tokens = new Set(text.replace(cityNames, " ").split(/[\s，,。·、：:|【】]+/));
  return exact ?? city.districts.find(name => tokens.has(shortName(name)))
    ?? allDistricts.find(name => tokens.has(shortName(name)))
    ?? text.match(/(?:^|[\s，,·])([\u4e00-\u9fff]{2,4}区)(?!域)/)?.[1];
}
const feeFieldNames = {
  服务费: "serviceFeeMonthly", 管理费: "serviceFeeMonthly", 物业费: "propertyFeeMonthly",
  取暖费: "heatingFeeAnnual", 供暖费: "heatingFeeAnnual",
} as const;
const feeAmounts = /(服务费|管理费|物业费|取暖费|供暖费)\s*[:：]?\s*[¥￥]?\s*(-?\d+(?:\.\d+)?)\s*(?:元|块)?(?:\s*(?:[/／]|每)\s*(月|年|季|天|日|㎡|平)|\s*(%|％|[kK千]))?/g;

function matchPhrase<T extends string | number>(text: string, options: [RegExp, T][]) {
  return options.find(([pattern]) => pattern.test(text))?.[1];
}

function rentalConditions(text: string): ListingRentalFields {
  const fields: ListingRentalFields = {
    paymentCycle: matchPhrase(text, [
      [/押\s*[一1]\s*付\s*(?:十二|12)(?!\d)/, "deposit1_pay12"],
      [/押\s*[一1]\s*付\s*[六6](?!\d)/, "deposit1_pay6"],
      [/押\s*[一1]\s*付\s*[一1](?!\d)/, "deposit1_pay1"],
      [/押\s*[一1]\s*付\s*[三3](?!\d)/, "deposit1_pay3"],
      [/押\s*[二两2]\s*付\s*[一1](?!\d)/, "deposit2_pay1"],
      [/押\s*[二两2]\s*付\s*[三3](?!\d)/, "deposit2_pay3"],
      [/押[一1]\s*半年付/, "deposit1_pay6"], [/押[一1]\s*年付/, "deposit1_pay12"],
    ]),
    agencyFeeMonths: matchPhrase(text, [
      [/(?:免|无|0)\s*中介(?:费)?|中介费\s*[:：]?\s*0(?:元|个?月|(?=$|[\s，,。]))/, 0],
      [/半个?月\s*中介费|中介费\s*[:：]?\s*半个?月/, 0.5],
      [/[一1]个?月\s*中介费|中介费\s*[:：]?\s*[一1]个?月/, 1],
    ]),
    utilityType: matchPhrase(text, [
      [/商电民水|民电商水|民水商电|商水民电/, "mixed"],
      [/商水商电/, "commercial"], [/民水民电/, "civil"], [/分表计费|分表水电/, "submetered"],
    ]),
    hasElevator: matchPhrase(text, [
      [/步梯|无电梯|没有电梯|不带电梯|爬楼/, "no"], [/电梯房|有电梯|带电梯/, "yes"],
    ]),
    orientation: matchPhrase(text, [
      [/南北/, "south_north"], [/朝南|南向/, "south"], [/朝北|北向/, "north"],
      [/朝东|东向/, "east"], [/朝西|西向/, "west"],
    ]),
    ownershipType: matchPhrase(text, [
      [/房东直租|业主直租/, "landlord_direct"],
      [/二房东|(?<!不许|不得|禁止|允许|可|不)转租/, "sublease"],
      [/自如|相寓|泊寓|冠寓|魔方公寓/, "managed_brand"], [/中介门店/, "agency"],
    ]),
    floorInfo: text.match(/(?<![\d./])\d{1,2}\s*\/\s*\d{1,2}\s*层|(?<![\d./])\d{1,2}\s*楼(?!栋|号|幢)|[高中低]楼层/)?.[0].replace(/\s/g, ""),
  };
  for (const [, label, amount, period, unsupportedUnit] of text.matchAll(feeAmounts)) {
    const key = feeFieldNames[label as keyof typeof feeFieldNames];
    const expectedPeriod = key === "heatingFeeAnnual" ? "年" : "月";
    const fee = Number(amount);
    if (!unsupportedUnit && (!period || period === expectedPeriod) && listingRentalFieldValidators[key](fee)) fields[key] = fee;
  }
  const date = text.match(/(?<!\d)(\d{4})(?:-|年)(\d{1,2})(?:-|月)(\d{1,2})日?\s*(?:可|起可|起)?入住/)
    ?? text.match(/(?:可入住(?:日期|时间)?|入住日期)\s*[:：]?\s*(\d{4})(?:-|年)(\d{1,2})(?:-|月)(\d{1,2})(?!\d)/);
  if (date) {
    const formatted = [date[1], date[2].padStart(2, "0"), date[3].padStart(2, "0")].join("-");
    if (listingRentalFieldValidators.moveInDate(formatted)) fields.moveInDate = formatted;
  }
  return fields;
}

function monthlyRent(text: string) {
  const cleaned = text.replace(/(?<=\d),(?=\d{3}(?!\d))/g, "").replace(feeAmounts, " ").replace(/(?:押金|中介费)\s*[:：]?\s*[￥¥]?\s*\d+(?:\.\d+)?(?:[kK千](?:\d+)?)?(?:元|块)?|202\d年|\d+(?:号线|楼|层|公里|km|米|m\b)/gi, " ");
  for (const pattern of [
    /(?:月租(?:金)?|租金|房租|价格|月付)\s*[:：]?\s*[￥¥]?\s*(\d+(?:\.\d+)?(?:[k千]\d*)?)/ig,
    /(?:[￥¥]\s*)(\d+(?:\.\d+)?(?:[k千]\d*)?)/ig,
    /(\d+(?:\.\d+)?(?:[k千]\d*)?)\s*(?:元\s*\/?\s*月|每月|\/月|元|押[一二三\d]付)/ig,
    /(\d+(?:\.\d+)?[k千]\d*)/ig,
  ]) for (const match of cleaned.matchAll(pattern)) {
    const [base, tail] = match[1].toLowerCase().split(/[k千]/);
    const value = tail === undefined ? +base : (+base + Number("0." + tail)) * 1000;
    if (value >= 300 && value <= 100000) return Math.round(value);
  }
}
function community(text: string, district?: string) {
  const noise = /急租|南北通透|精装修|近地铁|电梯房|步梯|单身公寓|豆瓣租房|闲鱼转租/g;
  const cleaned = text.replace(noise, " ").replace(/房东直租|随时看房|民水民电|精装急租|整租|合租|位于|小区名[称]?[:：]?|小区[:：]/g, " ")
    .replace(district ?? "\0", " ").replace(cityNames, " ");
  const header = text.replace(noise, " ").match(/【(?:整租|合租)[·•・]\s*([^\s·【】|，,]+)/)?.[1];
  const named = cleaned.match(/[\u4e00-\u9fffA-Za-z0-9]{1,16}(?:小区|家园|嘉园|花园|新城|西园|东园|南园|北园|公寓|大厦|广场|公馆|华府|新村|号院|苑|轩|湾|城|里|府)(?:[一二三四五\d]期)?/);
  const fallback = cleaned.match(/[\u4e00-\u9fff]{2,9}(?:地铁站|商圈)/);
  const value = (header ?? named?.[0] ?? fallback?.[0])?.replace(/^(?:小区|区域|近地铁|近|位于)[:：]?/, "").trim();
  if (value && value.length >= 2 && !/房东直租|随时看房|民水民电|精装急租|隐去/.test(value)) return value;
}
const core: IntakeCoreField[] = ["rent", "area", "layout", "communityQuery"];
export function parseListingTextLocal(rawText: string, cityCode?: string): LocalIntakeParseResult {
  const url = extractWebUrls(rawText)[0];
  const platformFor = (text: string) => platforms.find(([, match]) => match.test(text))?.[0];
  const redacted = redactIntakeText(rawText);
  const text = redacted.redactedText.replace(/https?:\/\/[^\s【】（）()，。；！？、]+/gi, " ")
    .replace(/(?:复制本条信息|打开【小红书】)[\s\S]*$/g, " ").replace(/【闲鱼】(?:https?:\/\/\S+)?/g, " ").replace(/😆\s*[A-Za-z0-9]+\s*😆/g, " ");
  const draft: ListingIntakeDraft = {
    ...rentalConditions(text),
    sourcePlatform: platformFor(url?.hostname ?? "") ?? platformFor(rawText) ?? "manual",
  };
  if (url) draft.sourceUrl = url.href;
  draft.rent = monthlyRent(text);
  const area = Number(text.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m²|m2|平方米|平米|平方|平|方)/i)?.[1]);
  if (area >= 5 && area <= 500) draft.area = area;
  const room = text.match(/主卧(?:独卫)?|次卧|单间/);
  if (/整租|整套/.test(text)) draft.rentalType = "entire";
  else if (room || /合租|找室友/.test(text)) draft.rentalType = "shared";
  const digits: Record<string,string> = { 一:"1", 二:"2", 两:"2", 三:"3", 四:"4", 五:"5", 零:"0" };
  const layout = text.replace(/[一二两三四五零]/g, n => digits[n]).match(/([1-9])(?:室|居)(?:室)?(?:\s*(\d)厅)?/);
  if (room && draft.rentalType === "shared") { draft.layout = "单间"; draft.extraHighlights = [room[0]]; }
  else if (layout) draft.layout = layout[1] + "室" + (layout[2] ?? "1") + "厅";
  else if (/开间|单身公寓|studio/i.test(text)) draft.layout = "开间";
  else if (/loft/i.test(text)) draft.layout = "Loft";
  draft.district = districtFromText(text, cityCode);
  draft.communityQuery = community(text, draft.district);
  draft.addressHint = draft.communityQuery;
  draft.title = [draft.communityQuery ?? draft.district, draft.layout, draft.rent ? draft.rent + "元/月" : ""].filter(Boolean).join(" ") || undefined;
  const missingCoreFields = core.filter(field => !draft[field]);
  const fieldSources = Object.fromEntries(Object.entries(draft).filter(([,v]) => v !== undefined).map(([k]) => [k, "regex"]));
  return { draft, ...redacted, missingCoreFields, fieldSources, confidence: missingCoreFields.length === 0 ? "high" : missingCoreFields.length <= 2 ? "medium" : "low" };
}
