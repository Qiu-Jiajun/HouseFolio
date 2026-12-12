import { compareOptionalNumberAsc, compareOptionalNumberDesc } from "@/lib/algorithm/portfolio";
import { zhCN } from "@/content/zh-cn";
import { isListingViewed } from "@/lib/local-store/viewing-state";
import { localEditCopy } from "@/content/zh-cn";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";

export type ViewingGroup = "pending" | "viewed" | "rejected";
export type GroupFilter = "all" | ViewingGroup;
export type SortKey = "planned" | "createdAtDesc" | "rentAsc" | "rentDesc" | "viewedAtDesc";
export type ViewingLogRow = {
  listing: Listing;
  record: ListingViewingRecord | null;
  group: ViewingGroup;
};

const copy = zhCN.viewingLog;
const statusText = zhCN.common.listingStatus;

export function toViewingGroup(
  listing: Listing,
  record: ListingViewingRecord | null,
): ViewingGroup {
  if (listing.status === "rejected") {
    return "rejected";
  }

  return isListingViewed(listing.status, record) ? "viewed" : "pending";
}

export function formatRating(value: number | undefined): string {
  return typeof value === "number" ? `${value}/5` : zhCN.common.pending;
}

export function formatCommute(listing: Listing): string {
  return typeof listing.commuteMinutes === "number"
    ? `${listing.commuteMinutes}${zhCN.common.minute}`
    : zhCN.common.pending;
}

export function toOptionalRating(value: string): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) &&
    parsed >= 1 &&
    parsed <= 5 &&
    Number.isInteger(parsed)
    ? parsed
    : undefined;
}

export function getCardMemoValue(viewed: boolean, record: ListingViewingRecord | null): string {
  if (!record) {
    return "";
  }

  if (viewed) {
    return record.postVisitImpression ?? "";
  }

  return record.preVisitMemo ?? "";
}

export function groupAccentClassName(group: ViewingGroup): string {
  if (group === "viewed") return "text-[#3f5632]";
  if (group === "rejected") return "text-[#72584d]";
  return "text-[#735722]";
}

export function groupBadgeClassName(group: ViewingGroup): string {
  if (group === "viewed") {
    return "bg-[#52673d] text-[#fffaf2]";
  }

  if (group === "rejected") {
    return "bg-[#876252] text-[#fffaf2]";
  }

  return "bg-[#806525] text-[#fffaf2]";
}

export function decisionBadgeClassName(group: ViewingGroup): string {
  if (group === "viewed") {
    return "bg-white/80 text-[#51623c]";
  }

  if (group === "rejected") {
    return "bg-white/75 text-[#72584d]";
  }

  return "bg-white/80 text-[#7a4f61]";
}

export function getDecisionStatusLabel(listing: Listing): string | null {
  if (listing.status === "visited" || listing.status === "rejected") {
    return null;
  }

  return statusText[listing.status];
}

export function formatDateTime(value: string | undefined, emptyLabel: string): string {
  return value ? value.replace("T", " ") : emptyLabel;
}

export function getCardTimeState(
  record: ListingViewingRecord | null,
  group: ViewingGroup,
): {
  emptyLabel: string;
  field: "plannedViewingAt" | "viewedAt";
  label: string;
  value: string | undefined;
} {
  if (group === "viewed") {
    return {
      emptyLabel: localEditCopy.unknownVisit,
      field: "viewedAt",
      label: copy.card.actualViewedAt,
      value: record?.viewedAt,
    };
  }

  if (group === "rejected" && (record?.viewedAt || record?.viewedWithoutTime)) {
    return {
      emptyLabel: localEditCopy.unknownVisit,
      field: "viewedAt",
      label: copy.card.actualViewedAt,
      value: record.viewedAt,
    };
  }

  return {
    emptyLabel: copy.card.noPlannedViewingAt,
    field: "plannedViewingAt",
    label:
      group === "rejected"
        ? copy.card.originalPlannedViewingAt
        : copy.card.plannedViewingAt,
    value: record?.plannedViewingAt,
  };
}


export function sortViewingLogRows(rows: ViewingLogRow[], sortKey: SortKey) {
  return [...rows].sort((a, b) => {
    if (sortKey === "planned") {
      return (a.record?.plannedViewingAt || "\uffff").localeCompare(b.record?.plannedViewingAt || "\uffff");
    }
    if (sortKey === "rentAsc") {
      return compareOptionalNumberAsc(a.listing.rent, b.listing.rent);
    }

    if (sortKey === "rentDesc") {
      return compareOptionalNumberDesc(a.listing.rent, b.listing.rent);
    }

    if (sortKey === "viewedAtDesc") {
      return (b.record?.viewedAt ?? "").localeCompare(a.record?.viewedAt ?? "");
    }

    return b.listing.createdAt.localeCompare(a.listing.createdAt);
  });
}

export function getGroupedRows(rows: ViewingLogRow[]): {
  group: ViewingGroup;
  rows: ViewingLogRow[];
}[] {
  const groupOrder: ViewingGroup[] = ["pending", "viewed", "rejected"];

  return groupOrder
    .map((group) => ({
      group,
      rows: rows.filter((row) => row.group === group),
    }))
    .filter((section) => section.rows.length > 0);
}
