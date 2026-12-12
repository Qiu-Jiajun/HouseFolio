"use client";

import { Modal } from "@/components/ui/modal";
import { useId, useState } from "react";
import { zhCN } from "@/content/zh-cn";
import { currentLocalMinute } from "@/lib/local-store/viewing-state";
import { formatDateTime } from "@/lib/viewing/viewing-log-grouping";

const copy = zhCN.viewingLog;

export function ViewingTimeControl({
  emptyLabel,
  label,
  value,
  onChange,
  onOpenChange,
}: {
  emptyLabel: string;
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  onOpenChange?: (isOpen: boolean) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const initialDateTime = value ?? currentLocalMinute();
  const [draftDate, setDraftDate] = useState(initialDateTime.slice(0, 10));
  const [draftTime, setDraftTime] = useState(initialDateTime.slice(11, 16));

  function openPicker() {
    const nextDateTime = value ?? currentLocalMinute();

    setDraftDate(nextDateTime.slice(0, 10));
    setDraftTime(nextDateTime.slice(11, 16));
    setIsOpen(true);
    onOpenChange?.(true);
  }

  function applyPickerValue() {
    if (draftDate && draftTime) {
      onChange(`${draftDate}T${draftTime}`);
      setIsOpen(false);
      onOpenChange?.(false);
    }
  }

  function closePicker() {
    setIsOpen(false);
    onOpenChange?.(false);
  }
  const titleId = useId();
  return (
    <div>
      <button
        type="button"
        onClick={openPicker}
        className="hf-field !text-left"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className="hf-muted block text-xs">{label}</span>
        <span className="mt-1 block">{formatDateTime(value, emptyLabel)}</span>
      </button>
      <Modal open={isOpen} titleId={titleId} onClose={closePicker}>
        <h2 id={titleId} className="text-xl font-semibold">
          {label}
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            {copy.card.viewedAtDateLabel}
            <input
              type="date"
              value={draftDate}
              onChange={(event) => setDraftDate(event.target.value)}
              className="hf-field mt-2"
            />
          </label>
          <label className="text-sm">
            {copy.card.viewedAtTimeLabel}
            <input
              type="time"
              value={draftTime}
              onChange={(event) => setDraftTime(event.target.value)}
              step="60"
              className="hf-field mt-2"
            />
          </label>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={applyPickerValue}
            disabled={!draftDate || !draftTime}
            className="hf-button hf-button-primary"
          >
            {copy.card.applyViewedAt}
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              closePicker();
            }}
            className="hf-button"
          >
            {copy.card.clearViewedAt}
          </button>
          <button type="button" onClick={closePicker} className="hf-button">
            {copy.drawer.close}
          </button>
        </div>
      </Modal>
    </div>
  );
}
