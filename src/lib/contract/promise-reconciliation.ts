import { reconciliationCopy as copy, zhCN } from "@/content/zh-cn";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { safeQuestion } from "./safe-question";
import type { ChecklistCandidate } from "./missing-clauses";

export type ReconciliationStatus = "matched" | "conflict" | "unmentioned";
export type PromiseReconciliationItem = {
  id: string; topic: string; expectedFromListing: string; status: ReconciliationStatus;
  detail: string; suggestedQuestion?: string;
};

function verdict(conflict: boolean, matched: boolean): ReconciliationStatus {
  return conflict ? "conflict" : matched ? "matched" : "unmentioned";
}

function feeStatus(text: string, fee: string) {
  const tenant = "(?:乙方|承租人|租客)", owner = "(?:甲方|出租人|房东)";
  const pays = (who: string) => new RegExp(who + "(?:自行|另行|负责)?(?:承担|支付|缴纳)[^，,。；;\\n]{0,12}" + fee +
    "|" + fee + "(?:费)?(?:由)?" + who + "(?:自行)?(?:承担|支付|缴纳)").test(text);
  return verdict(pays(tenant), pays(owner) || new RegExp("(?:免收|包含|已含|租金含|包)" + fee + "|" + fee + "(?:费)?(?:全免|免收|已含)").test(text));
}

type PromiseRecord = Pick<ListingViewingRecord, "verbalPromises">;
type ContractTerms = Pick<Listing, "rent" | "paymentCycle" | "utilityType" | "propertyFeeMonthly" | "serviceFeeMonthly">;

export function splitVerbalPromises(record: PromiseRecord | null) {
  return (record?.verbalPromises ?? "").split(/[\n;；。]/).map(item => item.trim()).filter(Boolean);
}

export function reconcileContractWithListing(text: string, listing: ContractTerms, record: PromiseRecord | null) {
  const items: PromiseReconciliationItem[] = [];
  function add(id: string, topic: string, expected: string, status: ReconciliationStatus, detail: string = copy.detail[status]) {
    const expectedFromListing = safeQuestion(expected);
    items.push({id, topic, expectedFromListing, status, detail, suggestedQuestion: status === "matched" ? undefined :
      safeQuestion(copy.question(topic, expectedFromListing))});
  }
  if (listing.rent !== undefined) {
    const match = text.match(/(?:每月租金|月租金?|租金每月)\s*(?:为|是|[:：])?\s*[¥￥]?\s*(\d[\d,，]*(?:\.\d+)?)\s*元?/);
    const rent = match ? Number(match[1].replace(/[,，]/g, "")) : undefined;
    const status = rent === undefined ? "unmentioned" : rent === listing.rent ? "matched" : "conflict";
    add("rent", copy.rent, copy.money(listing.rent), status, rent === undefined ? copy.detail.unmentioned : copy.rentDelta(rent, rent - listing.rent));
  }
  if (listing.paymentCycle && listing.paymentCycle !== "other") {
    const expected = zhCN.rentalTerms.options.paymentCycle[listing.paymentCycle];
    const match = text.match(/押\s*([一二两三四五六七八九十\d]+)\s*付\s*([一二两三四五六七八九十\d]+)/);
    const normalize = (value: string) => value.replace(/十二|[一二两三六]/g, n => ({十二:"12", 一:"1",二:"2",两:"2",三:"3",六:"6"})[n]!);
    const annual = /按年预付|年付|预付一年/.test(text);
    const status = match ? verdict(normalize(match[0].replace(/\s/g,"")) !== normalize(expected), true) :
      verdict(annual && !listing.paymentCycle.endsWith("pay12"), false);
    add("payment", copy.payment, expected, status, match ? safeQuestion(match[0]) : annual ? copy.annual : copy.detail.unmentioned);
  }
  if (listing.utilityType === "civil") add("utility", copy.utility, zhCN.rentalTerms.options.utilityType.civil,
    verdict(/商水商电|商业水电|水电.{0,6}商业标准|加价转供/.test(text), /民水民电|(?:民用|居民|市政)(?:水电|标准|价格|计费)/.test(text)));
  for (const [field, fee] of [["propertyFeeMonthly", copy.property], ["serviceFeeMonthly", copy.service]] as const) {
    if (listing[field] === 0) add(field, fee, copy.free(fee), feeStatus(text, fee));
  }
  splitVerbalPromises(record).forEach((promise, index) => {
    let topic: string = copy.other;
    let status: ReconciliationStatus = "unmentioned";
    if (/养猫|养狗|养宠|饲养宠物/.test(promise)) {
      topic = copy.pet;
      const animal = promise.includes("猫") ? "猫" : promise.includes("狗") ? "狗" : "宠物";
      const target = "(?:饲养|养)(?:宠物|宠|" + animal + ")";
      const forbid = new RegExp("(?:禁止|不得|不许|不可|不允许)" + target).test(text);
      const allow = new RegExp("(?:允许|同意|可以|可)" + target).test(text);
      status = /不能|禁止|不得|不可/.test(promise) ? verdict(!forbid && allow, forbid) : verdict(forbid, allow);
    } else if (/免租|搬家期/.test(promise)) {
      topic = copy.grace;
      const days = (s: string) => s.match(/(?:免租(?:期)?|搬家期)\s*(?:为)?\s*(\d+)\s*天/)?.[1];
      const expected = days(promise), written = days(text);
      status = verdict(/不(?:设|提供)免租|无免租/.test(text) || !!(expected && written && expected !== written),
        /免租期|免租\s*\d+\s*天|搬家免租/.test(text));
    } else if (/转租|短租/.test(promise)) {
      topic = copy.sublet;
      status = verdict(/(?:禁止|不得|不允许)(?:转租|短租)/.test(text), /(?:允许|同意|可以|可)(?:转租|短租|提前解约)/.test(text));
    } else {
      const fee = [copy.propertyShort, copy.heating, copy.internet].find(word => promise.includes(word));
      if (fee && /包|免/.test(promise)) { topic = fee; status = feeStatus(text, fee); }
    }
    add("promise-" + index, topic, promise, status);
  });
  return items;
}

export function reconciliationToChecklistCandidates(items: readonly PromiseReconciliationItem[]): ChecklistCandidate[] {
  return items.filter(item => item.status !== "matched").map(item => ({
    id: "reconcile-" + item.id, category: "manual", source: "manual",
    text: safeQuestion(item.suggestedQuestion ?? copy.question(item.topic, item.expectedFromListing)),
  }));
}
