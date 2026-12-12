"use client";

import { useEffect, useRef, useState } from "react";
import { zhCN } from "@/content/zh-cn";
import { LocalEditConflict } from "@/components/local-edit-conflict";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";
import { getCardMemoValue } from "@/lib/viewing/viewing-log-grouping";

const copy = zhCN.viewingLog;

export function CardMemoControl({
  viewed,
  record,
  onChange,
  onEdit,
}: {
  record: ListingViewingRecord | null;
  viewed: boolean;
  onEdit: () => void;
  onChange: (value: string | undefined) => void;
}) {
  const savedValue = getCardMemoValue(viewed, record);
  const [value, setValue] = useState(savedValue);
  const [isExpanded, setIsExpanded] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const source = JSON.stringify([viewed, savedValue]);
  const [base, setBase] = useState({ source, value: savedValue });
  const dirty = value !== base.value;
  const conflict = source !== base.source && dirty;
  if (source !== base.source && !dirty) {
    setBase({ source, value: savedValue });
    setValue(savedValue);
  }
  function resetToCurrent() {
    setValue(savedValue);
    setBase({ source, value: savedValue });
  }
  function saveMemo() {
    const trimmed = value.trim();
    if (trimmed !== savedValue) onChange(trimmed || undefined);
    setBase({ source: JSON.stringify([viewed, trimmed]), value: trimmed });
    setValue(trimmed);
  }

  useEffect(() => {
    const textarea = textareaRef.current;

    if (!textarea) {
      return;
    }

    textarea.style.height = isExpanded ? "auto" : "4.5rem";

    if (isExpanded) {
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [isExpanded, value]);

  return (
    <div className="block rounded-2xl border border-[#eadfcd] bg-white/85 p-4 transition focus-within:border-[#d8cdbc]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#6f665a]">
          {copy.card.recordSummary}
        </span>
        <button
          type="button"
          onClick={() => setIsExpanded((current) => !current)}
          className="rounded-full border border-[#d8cdbc] bg-[#fffaf2] min-h-11 px-3 py-1 text-xs font-medium text-[#6a5f50] transition hover:bg-[#f4eadb]"
          aria-expanded={isExpanded}
        >
          {isExpanded ? copy.card.collapseMemo : copy.card.expandMemo}
        </button>
      </div>
      <textarea
        ref={textareaRef}
        aria-label={copy.card.recordSummary}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          onEdit();
        }}
        onClick={() => setIsExpanded(true)}
        onFocus={() => setIsExpanded(true)}
        onBlur={() => {
          if (!conflict && dirty) saveMemo();
        }}
        rows={3}
        placeholder={copy.card.emptyMemo}
        className="mt-2 w-full resize-none overflow-hidden bg-transparent text-sm leading-6 text-[#514b40] outline-none placeholder:text-[#6f675c]"
      />
      {conflict && <LocalEditConflict reload={resetToCurrent} overwrite={saveMemo} />}
    </div>
  );
}
