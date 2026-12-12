import { aidCopy, zhCN } from "@/content/zh-cn";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";

export function generateWechatConfirmation(listing: Partial<Listing>, viewing?: Pick<ListingViewingRecord, "verbalPromises"> | null) {
  const c = aidCopy.letter;
  const options = zhCN.rentalTerms.options;
  const amount = (n: number | undefined, unit: string) => n === undefined ? c.unknown : n + unit;
  const agency = listing.agencyFeeMonths;
  const charges = agency !== undefined && listing.rent !== undefined
    ? amount(Math.round(agency * listing.rent * 100) / 100, c.money) : amount(agency, c.months);
  const rows = [
    [c.rent, amount(listing.rent, c.monthly), listing.paymentCycle ? options.paymentCycle[listing.paymentCycle] : c.unknown],
    [c.fees, charges],
    [c.service, amount(listing.serviceFeeMonthly, c.monthly)],
    [c.property, amount(listing.propertyFeeMonthly, c.monthly)],
    [c.heating, options.heatingType[listing.heatingType ?? "unknown"], amount(listing.heatingFeeAnnual, c.annual)],
    [c.utility, options.utilityType[listing.utilityType ?? "unknown"]],
    [c.free, amount(listing.freeRentDays, c.days)],
    [c.filing, options.registrationSupport[listing.registrationSupport ?? "unknown"]],
    [c.move, listing.moveInDate || c.unknown],
  ];
  if (viewing?.verbalPromises?.trim()) rows.push([c.promises, viewing.verbalPromises.trim()]);
  return [c.hello, "", ...rows.map(([name, ...fields], i) => (i + 1) + ". " + name + " · " + fields.join("，")),
    "", c.thanks].join("\n");
}
