"use client";
import { getContractRuleMeta } from "@/lib/contract/risk-rules";
import { useState } from "react";
import { contractDeskCopy as desk, contractUpgradeCopy as copy } from "@/content/zh-cn";
import { checklistMarkdown, findMissingClauses, ownershipChecks, type ChecklistCandidate } from "@/lib/contract/missing-clauses";
import type { ContractRiskFinding } from "@/lib/contract/types";
import { reconciliationToChecklistCandidates, type PromiseReconciliationItem } from "@/lib/contract/promise-reconciliation";
import { safeQuestion, saveListingContractChecklist } from "@/lib/local-store/listing-contract-checklists";
import type { ContractReviewFullRedactedExplanationOutput } from "@/types/ai-contract-review-explanation";

type Props = { text: string; findings: readonly ContractRiskFinding[]; ai: ContractReviewFullRedactedExplanationOutput | null;
  listings: readonly {id:string; title:string}[]; selectedListingId:string; onSelectListing:(id:string)=>void; onArchive:()=>void;
  listingLabel?:string; riskSummary:string; reconciliation:readonly PromiseReconciliationItem[] };

export function ContractChecklistBuilder({ text, findings, ai, listings, selectedListingId:target, onSelectListing,
  listingLabel, riskSummary, reconciliation, onArchive }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const ruleQuestions: ChecklistCandidate[] = [...new Set(findings.map(f => f.riskId))].map(id =>
    ({ id, text: getContractRuleMeta(id).suggestedQuestion, category: "rule", source: "rule" }));
  const aiTexts = ai ? [...ai.ruleSignalExplanations, ...ai.supplementalAttentionItems].flatMap(item => item.preSigningQuestionsZh) : [];
  const aiQuestions: ChecklistCandidate[] = [...new Set(aiTexts.map(safeQuestion).filter(Boolean))].map((question, i) =>
    ({ id: "ai-" + i, text: question, category: "ai", source: "ai" }));
  const groups: [string, ChecklistCandidate[]][] = [[copy.missingTitle, findMissingClauses(text)], [copy.verifyTitle, ownershipChecks],
    [copy.ruleTitle, ruleQuestions], [desk.reconcile, reconciliationToChecklistCandidates(reconciliation)], [copy.aiTitle, aiQuestions]];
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
    try { saveListingContractChecklist(target, checked); onArchive(); setMessage(copy.saved); }
    catch { setMessage(copy.failed); }
  }
  return <section className="contract-stage contract-checklist">
    <h2 className="text-xl font-semibold">{desk.checklist}</h2><p className="hf-muted">{copy.selectHint}</p>
    {groups.map(([title, items]) => items.length > 0 ? <fieldset key={title} className="space-y-1">
      <legend className="font-semibold">{title}</legend>
      {items.map(item => <label key={item.id} className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={selected.includes(item.text)} onChange={event =>
          setSelected(event.target.checked ? [...selected, item.text] : selected.filter(value => value !== item.text))} />
        {item.text}</label>)}
    </fieldset> : title === copy.missingTitle ? <p key={title}>{copy.noneMissing}</p> : null)}
    <div className="flex flex-wrap gap-3">
      <button type="button" className="hf-button" disabled={!checked.length} onClick={copyItems}>{copy.copy}</button>
      <button type="button" className="hf-button" disabled={!checked.length} onClick={download}>{copy.download}</button>
      <button type="button" className="hf-button" disabled={!checked.length} onClick={() => window.print()}>{desk.print}</button>
    </div>
    <label className="block">{copy.listing}
      <select className="hf-field" value={hasTarget ? target : ""} onChange={e => onSelectListing(e.target.value)}>
        <option value="">{listings.length ? copy.pick : copy.noListings}</option>
        {listings.map(listing => <option value={listing.id} key={listing.id}>{listing.title}</option>)}
      </select>
    </label>
    <button type="button" className="hf-button" disabled={!checked.length || !hasTarget} onClick={save}>{copy.save}</button>
    <article className="contract-print"><h1>{desk.sheet}</h1><h2>{listingLabel || desk.unbound}</h2>
      <p>{riskSummary}</p><h3>{desk.conflictTitle}</h3><p>{reconciliation.filter(r => r.status === "conflict").map(r => r.topic + " · " + r.expectedFromListing).join(" / ") || desk.none}</p>
      <h3>{copy.title}</h3><ul>{checked.map(item => <li key={item.id}>☐ {item.text}</li>)}</ul></article>
    {message && <p role="status">{message}</p>}
  </section>;
}
