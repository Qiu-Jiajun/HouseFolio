"use client";

import { useId } from "react";
import { zhCN } from "@/content/zh-cn";
import type { ListingSubjectiveRatings } from "@/types/listing-note";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { type ViewingGroup, formatRating } from "@/lib/viewing/viewing-log-grouping";

const copy = zhCN.viewingLog;
const ratingOptionValues = Array.from({ length: 5 }, (_, index) => index + 1);

function StarRatingControl({
  label,
  value,
  onChange,
  icon,
  filledClassName,
  emptyClassName,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  icon: string;
  filledClassName: string;
  emptyClassName: string;
}) {
  const groupId = useId();
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 py-1">
      <span className="text-sm font-medium text-[#4c5130]">
        {label}: {formatRating(value)}
      </span>
      <div className="flex items-center" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((ratingValue) => (
          <label
            key={ratingValue}
            className="hf-rating-option relative grid h-11 w-11 cursor-pointer place-items-center rounded-lg text-2xl"
          >
            <input
              className="sr-only"
              type="radio"
              name={groupId}
              value={ratingValue}
              checked={value === ratingValue}
              onChange={() => onChange(ratingValue)}
              aria-label={label + " " + ratingValue + "/5"}
            />
            <span
              aria-hidden="true"
              className={
                (value ?? 0) >= ratingValue ? filledClassName : emptyClassName
              }
            >
              {icon}
            </span>
          </label>
        ))}
      </div>
      {value ? (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="min-h-11 px-2 text-xs text-[#6f665a] underline"
        >
          {copy.card.clearRating}
        </button>
      ) : null}
    </div>
  );
}

export function ViewingRating({
  group,
  record,
  onChange,
}: {
  group: ViewingGroup;
  record: ListingViewingRecord | null;
  onChange: (value: number | undefined) => void;
}) {
  const showsOverall = group === "viewed" || Boolean(record?.viewedAt);
  const label = showsOverall
    ? copy.card.overallRating
    : copy.card.expectedRating;
  const value = showsOverall ? record?.overallRating : record?.expectedRating;
  const icon = showsOverall ? "★" : "♥";

  return (
    <StarRatingControl
      label={label}
      value={value}
      onChange={onChange}
      icon={icon}
      filledClassName={showsOverall ? "text-[#d9a441]" : "text-[#806525]"}
      emptyClassName={showsOverall ? "text-[#d6cfc2]" : "text-[#d8d3c2]"}
    />
  );
}

export function RatingSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm text-[#5d584d]">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-2xl border border-[#ddd2c0] bg-white px-4 py-3 text-sm text-[#282417] outline-none focus:border-[#8a8f55] focus:ring-2 focus:ring-[#d8deb5]"
      >
        <option value="">{copy.drawer.ratingEmpty}</option>
        {ratingOptionValues.map((option) => (
          <option key={option} value={option}>
            {option} / 5
          </option>
        ))}
      </select>
    </label>
  );
}

export function ReadOnlyRatings({
  ratings,
}: {
  ratings: ListingSubjectiveRatings | null;
}) {
  return (
    <div className="rounded-2xl border border-[#e2d8ca] bg-[#fffaf2] p-4">
      <p className="text-sm font-medium text-[#282417]">
        {copy.drawer.subjectiveRatings.title}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-[#5f5a50]">
        <span>
          {copy.drawer.subjectiveRatings.light}:{" "}
          {ratings?.light ?? zhCN.common.pending}
        </span>
        <span>
          {copy.drawer.subjectiveRatings.quiet}:{" "}
          {ratings?.quiet ?? zhCN.common.pending}
        </span>
        <span>
          {copy.drawer.subjectiveRatings.decoration}:{" "}
          {ratings?.decoration ?? zhCN.common.pending}
        </span>
      </div>
    </div>
  );
}
