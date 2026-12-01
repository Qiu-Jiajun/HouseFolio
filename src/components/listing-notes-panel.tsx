"use client";

import { FormEvent, useEffect, useState } from "react";
import { useLocalEditor } from "./use-local-editor";
import { LocalEditConflict } from "./local-edit-conflict";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { zhCN, uiCopy } from "@/content/zh-cn";
import {
  loadListingNotes,
  loadListingRatings,
  saveListingNote,
  saveListingRatings,
} from "@/lib/local-store/listing-notes";
import type {
  ListingNote,
  ListingSubjectiveRatings,
} from "@/types/listing-note";

type ListingNotesPanelProps = {
  listingId: string;
  onRatingsSaved?: () => void;
};

function RatingSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm text-slate-300">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
      >
        {zhCN.listingNotesPanel.ratings.options.map((option, index) => (
          <option key={option} value={index + 1}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ListingNotesPanel({
  listingId,
  onRatingsSaved,
}: ListingNotesPanelProps) {
  const [notes, setNotes] = useState<ListingNote[]>([]);
  const [noteContent, setNoteContent] = useState("");
  const [light, setLight] = useState(3);
  const [quiet, setQuiet] = useState(3);
  const [decoration, setDecoration] = useState(3);
  const [savedMessage, setSavedMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const version = () => JSON.stringify(loadListingRatings(listingId));
  function refreshRatings() {
    const ratings = loadListingRatings(listingId);
    setLight(ratings?.light ?? 3);
    setQuiet(ratings?.quiet ?? 3);
    setDecoration(ratings?.decoration ?? 3);
  }
  const editor = useLocalEditor(version, refreshRatings);
  const { reset } = editor;
  useEffect(() => {
    const notes = () => setNotes(loadListingNotes(listingId));
    const timer = window.setTimeout(() => { notes(); refreshRatings(); reset(version()); }, 0);
    const off = subscribeToListingChanges(notes);
    return () => { window.clearTimeout(timer); off(); };
    // Rating conflicts and note additions are handled independently.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId, reset]);

  function handleSaveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavedMessage("");

    const trimmedContent = noteContent.trim();

    if (!trimmedContent) {
      return;
    }

    const nextNote: ListingNote = {
      id: `note-${Date.now()}`,
      listingId,
      content: trimmedContent,
      createdAt: new Date().toISOString(),
    };

    setSaveError("");
    try {
      saveListingNote(nextNote);
      setNotes(loadListingNotes(listingId));
      setNoteContent("");
      setSavedMessage(zhCN.listingNotesPanel.savedMessages.noteSaved);
    } catch {
      setSavedMessage("");
      setSaveError(uiCopy.saveError);
    }
  }

  function handleSaveRatings(force = false) {
    if (!editor.canSave(force)) return;
    const nextRatings: ListingSubjectiveRatings = {
      listingId,
      light,
      quiet,
      decoration,
      updatedAt: new Date().toISOString(),
    };

    setSaveError("");
    try {
      saveListingRatings(nextRatings);
      editor.reset(version());
      setSavedMessage(zhCN.listingNotesPanel.savedMessages.ratingsSaved);
      onRatingsSaved?.();
    } catch {
      setSavedMessage("");
      setSaveError(uiCopy.saveError);
    }
  }

  const averageRating = ((light + quiet + decoration) / 3).toFixed(1);

  return (
    <div
      className="hf-panel"
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) editor.markDirty();
        setSavedMessage("");
        setSaveError("");
      }}
    >
      {editor.conflict && <LocalEditConflict reload={editor.refresh} overwrite={() => handleSaveRatings(true)} />}
      <h2 className="text-xl font-semibold text-[#28291e]">
        {zhCN.listingNotesPanel.title}
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-400">
        {zhCN.listingNotesPanel.description}
      </p>

      {saveError ? (
        <p role="alert" className="hf-error mt-4">
          {saveError}
        </p>
      ) : null}
      {savedMessage ? (
        <div
          role="status"
          className="mt-5 rounded-xl border border-emerald-900 bg-emerald-950 px-4 py-3 text-sm text-emerald-200"
        >
          {savedMessage}
        </div>
      ) : null}

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        <RatingSelect
          label={zhCN.listingNotesPanel.ratings.light}
          value={light}
          onChange={setLight}
        />
        <RatingSelect
          label={zhCN.listingNotesPanel.ratings.quiet}
          value={quiet}
          onChange={setQuiet}
        />
        <RatingSelect
          label={zhCN.listingNotesPanel.ratings.decoration}
          value={decoration}
          onChange={setDecoration}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950 p-4">
        <p className="text-sm text-slate-400">
          {zhCN.listingNotesPanel.ratings.averageLabel}
          <span className="ml-2 text-lg font-semibold text-white">
            {averageRating}
          </span>
        </p>

        <button
          type="button"
          onClick={() => handleSaveRatings()}
          className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950 hover:bg-slate-200"
        >
          {zhCN.listingNotesPanel.ratings.saveButton}
        </button>
      </div>

      <form onSubmit={handleSaveNote} className="mt-8">
        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.listingNotesPanel.note.label}
          </span>
          <textarea
            value={noteContent}
            onChange={(event) => setNoteContent(event.target.value)}
            rows={5}
            placeholder={zhCN.listingNotesPanel.note.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm leading-6 text-white outline-none focus:border-slate-400"
          />
        </label>

        <button
          type="submit"
          className="mt-4 rounded-full border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          {zhCN.listingNotesPanel.note.saveButton}
        </button>
      </form>

      <div className="mt-8">
        <h3 className="text-lg font-semibold text-white">
          {zhCN.listingNotesPanel.savedNotes.title}
        </h3>

        {notes.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            {zhCN.listingNotesPanel.savedNotes.empty}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {notes.map((note) => (
              <article
                key={note.id}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <p className="text-sm leading-6 text-slate-300">
                  {note.content}
                </p>
                <p className="mt-3 text-xs text-slate-600">
                  {note.createdAt ? new Date(note.createdAt).toLocaleString("zh-CN") : "未记录时间"}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
