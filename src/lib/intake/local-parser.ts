import type { ListingSourcePlatform } from "@/types/listing";
import type { IntakeCoreField, ListingIntakeDraft, LocalIntakeParseResult } from "@/types/listing-intake";
import { extractWebUrls, redactIntakeText } from "./redact-intake-text";

const platforms: [ListingSourcePlatform, RegExp][] = [
  ["beike", /贝壳|(?:^|\.)ke\.com$/i], ["lianjia", /链家|lianjia/i], ["xiaohongshu", /小红书|xiaohongshu|xhslink|xhs\.cn/i],
  ["ziroom", /自如|ziroom/i], ["xiangyu", /相寓|xiangyu/i], ["boyu", /泊寓|portapartment/i], ["guanyu", /冠寓|iguanyu/i],
  ["58", /58同城|58\.com/i], ["anjuke", /安居客|anjuke/i], ["woaiwojia", /我爱我家|5i5j/i],
  ["douban", /豆瓣|douban/i], ["xianyu", /闲鱼|goofish|m\.tb\.cn/i], ["fangtianxia", /房天下|fang\.com/i],
  ["local_agency_store", /中介门店|中介|经纪人/], ["landlord_direct", /房东直租/], ["wechat_moments", /微信|朋友圈/],
];
const districts = /朝阳|海淀|西城|东城|丰台|昌平|通州|大兴|顺义|石景山|房山|门头沟|密云|怀柔|平谷|延庆|亦庄/;
function monthlyRent(text: string) {
  const cleaned = text.replace(/(?:押金|中介费|服务费|物业费|取暖费)\s*[:：]?\s*[￥¥]?\s*\d+(?:\.\d+)?(?:[kK千](?:\d+)?)?(?:元|块)?|202\d年|\d+(?:号线|楼|层|公里|km|米|m\b)/gi, " ");
  for (const pattern of [
    /(?:月租(?:金)?|租金|房租|价格)\s*[:：]?\s*[￥¥]?\s*(\d+(?:\.\d+)?(?:[k千]\d*)?)/ig,
    /(?:[￥¥]\s*)(\d+(?:\.\d+)?(?:[k千]\d*)?)/ig,
    /(\d+(?:\.\d+)?(?:[k千]\d*)?)\s*(?:元\s*\/?\s*月|\/月|元|押[一二三\d]付)/ig,
    /(\d+(?:\.\d+)?[k千]\d*)/ig,
  ]) for (const match of cleaned.matchAll(pattern)) {
    const [base, tail] = match[1].toLowerCase().split(/[k千]/);
    const value = tail === undefined ? +base : (+base + Number("0." + tail)) * 1000;
    if (value >= 300 && value <= 100000) return Math.round(value);
  }
}
function community(text: string, district?: string) {
  const cleaned = text.replace(/房东直租|随时看房|民水民电|精装急租|整租|合租|北京(?:市)?|位于|小区名[称]?[:：]?|小区[:：]/g, " ")
    .replace(district?.replace(/区$/, "") ?? "\0", " ").replace(/(^|\s)区/g, " ");
  const header = text.match(/【(?:整租|合租)[·•・]\s*([^\s·【】|，,]+)/)?.[1];
  const named = cleaned.match(/[\u4e00-\u9fffA-Za-z0-9]{1,16}(?:小区|家园|嘉园|花园|新城|西园|东园|南园|北园|公寓|大厦|广场|公馆|华府|新村|号院|苑|轩|湾|城|里|府)(?:[一二三四五\d]期)?/);
  const fallback = cleaned.match(/[\u4e00-\u9fff]{2,9}(?:地铁站|商圈)/);
  const value = (header ?? named?.[0] ?? fallback?.[0])?.replace(/^(?:小区|区域|近地铁|近|位于)[:：]?/, "").trim();
  if (value && value.length >= 2 && !/房东直租|随时看房|民水民电|精装急租|隐去/.test(value)) return value;
}
const core: IntakeCoreField[] = ["rent", "area", "layout", "communityQuery"];
export function parseListingTextLocal(rawText: string): LocalIntakeParseResult {
  const url = extractWebUrls(rawText)[0];
  const platformFor = (text: string) => platforms.find(([, match]) => match.test(text))?.[0];
  const redacted = redactIntakeText(rawText);
  const text = redacted.redactedText.replace(/https?:\/\/[^\s【】（）()，。；！？、]+/gi, " ")
    .replace(/(?:复制本条信息|打开【小红书】)[\s\S]*$/g, " ").replace(/【闲鱼】(?:https?:\/\/\S+)?/g, " ").replace(/😆\s*[A-Za-z0-9]+\s*😆/g, " ");
  const draft: ListingIntakeDraft = { sourcePlatform: platformFor(url?.hostname ?? "") ?? platformFor(rawText) ?? "manual" };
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
  else if (/开间|studio/i.test(text)) draft.layout = "开间";
  else if (/loft/i.test(text)) draft.layout = "Loft";
  const known = text.match(districts)?.[0];
  draft.district = known ? known + (known === "亦庄" ? "" : "区") : text.match(/(?:^|[\s，,·])([\u4e00-\u9fff]{2,4}区)(?!域)/)?.[1];
  draft.communityQuery = community(text, draft.district);
  draft.addressHint = draft.communityQuery;
  draft.title = [draft.communityQuery ?? draft.district, draft.layout, draft.rent ? draft.rent + "元/月" : ""].filter(Boolean).join(" ") || undefined;
  const missingCoreFields = core.filter(field => !draft[field]);
  const fieldSources = Object.fromEntries(Object.entries(draft).filter(([,v]) => v !== undefined).map(([k]) => [k, "regex"]));
  return { draft, ...redacted, missingCoreFields, fieldSources, confidence: missingCoreFields.length === 0 ? "high" : missingCoreFields.length <= 2 ? "medium" : "low" };
}
