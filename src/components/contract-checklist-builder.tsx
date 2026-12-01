"use client";
import { useEffect, useState } from "react";
import { contractUpgradeCopy as copy } from "@/content/zh-cn";
import { checklistMarkdown, findMissingClauses, ownershipChecks, type ChecklistCandidate } from "@/lib/contract/missing-clauses";
import type { ContractRiskFinding } from "@/lib/contract/types";
import { loadLocalListings } from "@/lib/local-store/listings";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { safeQuestion, saveListingContractChecklist } from "@/lib/local-store/listing-contract-checklists";
import type { ContractReviewFullRedactedExplanationOutput } from "@/types/ai-contract-review-explanation";

type Props = { text: string; findings: readonly ContractRiskFinding[]; ai: ContractReviewFullRedactedExplanationOutput | null };

export function ContractChecklistBuilder({ text, findings, ai }: Props) {
  const [listings, setListings] = useState<{ id: string; title: string }[]>([]);
  const [target, setTarget] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const refresh = () => setListings(loadLocalListings());
    const timer = setTimeout(refresh, 0);
    const unsubscribe = subscribeToListingChanges(refresh);
    return () => { clearTimeout(timer); unsubscribe(); };
  }, []);
  const ruleQuestions: ChecklistCandidate[] = [...new Set(findings.map(f => f.riskId))].map(id =>
    ({ id, text: copy.rules[id][1], category: "rule", source: "rule" }));
  const aiTexts = ai ? [...ai.ruleSignalExplanations, ...ai.supplementalAttentionItems].flatMap(item => item.preSigningQuestionsZh) : [];
  const aiQuestions: ChecklistCandidate[] = [...new Set(aiTexts.map(safeQuestion).filter(Boolean))].map((question, i) =>
    ({ id: "ai-" + i, text: question, category: "ai", source: "ai" }));
  const groups: [string, ChecklistCandidate[]][] = [[copy.missingTitle, findMissingClauses(text)], [copy.verifyTitle, ownershipChecks],
    [copy.ruleTitle, ruleQuestions], [copy.aiTitle, aiQuestions]];
  const checked = groups.flatMap(([, items]) => items.filter(item => selected.includes(item.text)));
  const hasTarget = listings.some(listing => listing.id === target);

  async function copyItems() {
    try { await navigator.clipboard.writeText(checklistMarkdown(checked)); setMessage(copy.copied); }
    catch { setMessage(copy.failed); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([checklistMarkdown(checked)], {type: "text/markdown;charset=utf-8"}));
    const link = document.createElement("a");
    link.download = "housefolio-checklist.md"; link.href = url; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  function save() {
    try { saveListingContractChecklist(target, checked); setMessage(copy.saved); }
    catch { setMessage(copy.failed); }
  }
  return <section className="hf-panel mt-6 space-y-4">
    <h2 className="text-xl font-semibold">{copy.title}</h2><p className="hf-muted">{copy.selectHint}</p>
    {groups.map(([title, items]) => items.length > 0 ? <fieldset key={title} className="space-y-1">
      <legend className="font-semibold">{title}</legend>
      {items.map(item => <label key={item.id} className="flex min-h-10 items-center gap-3">
        <input type="checkbox" checked={selected.includes(item.text)} onChange={event =>
          setSelected(event.target.checked ? [...selected, item.text] : selected.filter(value => value !== item.text))} />
        {item.text}</label>)}
    </fieldset> : title === copy.missingTitle ? <p key={title}>{copy.noneMissing}</p> : null)}
    <div className="flex flex-wrap gap-3">
      <button type="button" className="hf-button" disabled={!checked.length} onClick={copyItems}>{copy.copy}</button>
      <button type="button" className="hf-button" disabled={!checked.length} onClick={download}>{copy.download}</button>
    </div>
    <label className="block">{copy.listing}
      <select className="hf-input" value={hasTarget ? target : ""} onChange={e => setTarget(e.target.value)}>
        <option value="">{listings.length ? copy.pick : copy.noListings}</option>
        {listings.map(listing => <option value={listing.id} key={listing.id}>{listing.title}</option>)}
      </select>
    </label>
    <button type="button" className="hf-button" disabled={!checked.length || !hasTarget} onClick={save}>{copy.save}</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
