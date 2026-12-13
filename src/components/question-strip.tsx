"use client";

import { useState } from "react";
import { detailEssentialsCopy as copy, discreetCopy } from "@/content/zh-cn";
import type { NextQuestion } from "@/lib/evidence/next-question";

export function QuestionStrip({ question }: { question: NextQuestion | null }) {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  if (!question) return null;
  const { badge, question: text, sourceLabel, targetHash, totalCount } = question;
  async function copyQuestion() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return <div className="hf-question-strip">
    <div data-private="">
      <p><strong>{badge}</strong> · {sourceLabel}</p>
      {status === "manual"
        ? <label>{copy.manual}<textarea className="hf-field" readOnly rows={3} onFocus={e => e.target.select()} value={text} /></label>
        : <blockquote>{text}</blockquote>}
      <div className="hf-question-actions">
        <button type="button" onClick={copyQuestion} aria-live="polite">{status === "copied" ? copy.copied : copy.copy}</button>
        <a href={targetHash}>{copy.basis}</a>
        {totalCount > 1 && <a href={targetHash}>{copy.more(totalCount - 1)}</a>}
      </div>
    </div>
    <span className="hf-covered">{discreetCopy.notes}</span>
  </div>;
}
