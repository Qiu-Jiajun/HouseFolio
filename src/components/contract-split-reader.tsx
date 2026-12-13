"use client";

import { useRef, useState } from "react";
import { contractDeskCopy as desk, contractReviewCopy, readerCopy as copy } from "@/content/zh-cn";
import type { ContractClauseSegment } from "@/lib/contract/clause-segmentation";
import type { ContractRiskFinding, ContractRiskPriority } from "@/lib/contract/types";
import type { ChecklistCandidate } from "@/lib/contract/missing-clauses";
import type { PromiseReconciliationItem } from "@/lib/contract/promise-reconciliation";
import { locatePromiseClauseIndex, promiseTerms, splitHighlightedRuns } from "@/lib/contract/clause-highlight";
import { resolveLegalBasisForFinding } from "@/lib/contract/legal-basis-resolver";
import { getContractRuleMeta } from "@/lib/contract/risk-rules";
import { useToast } from "./ui/toast";

type Props = {
  clauses: readonly ContractClauseSegment[];
  findings: readonly ContractRiskFinding[];
  reconciliation: readonly PromiseReconciliationItem[];
  levelFilter: "all" | ContractRiskPriority;
  boundListingId?: string;
  onAddChecklist: (candidate: ChecklistCandidate) => void;
};

export function ContractSplitReader({ clauses, findings, reconciliation, levelFilter, boundListingId, onAddChecklist }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [expanded, setExpanded] = useState("");
  const source = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const local = contractReviewCopy.localRisk;
  const promises = reconciliation.map(item => ({
    item, index: item.status === "unmentioned" ? null : locatePromiseClauseIndex(clauses, item.topic, item.detail),
  }));
  const aligned = promises.filter(p => p.item.status === "matched");
  const segments = clauses.map((clause, index) => {
    const risks = findings.filter(f => f.clauseIndex === index);
    const terms = promises.filter(p => p.index === index).flatMap(p => [...promiseTerms(p.item.topic), p.item.detail]);
    const phrases = [...terms, ...risks.flatMap(f => f.matchedPhrases)];
    return <section key={clause.id} data-active={active === index}>
      <h4>{clause.title} {risks.length > 0 && <span className="contract-badge">{copy.hits(risks.length)}</span>}</h4>
      <p>{splitHighlightedRuns(clause.text, phrases).map((run, i) =>
        run.highlighted ? <mark className="hf-clause-mark" key={i}>{run.text}</mark> : run.text)}</p>
    </section>;
  });

  function locate(index: number) {
    setActive(index);
    source.current?.children[index]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  async function copyText(text: string) {
    try { await navigator.clipboard.writeText(text); toast(copy.copied); }
    catch { toast(copy.denied); }
  }
  function actions(index: number | null, candidate: ChecklistCandidate, key: string) {
    const open = expanded === key;
    return <>
      <p className="hf-reader-question"><b>{copy.question}</b> · {candidate.text}</p>
      <div className="hf-reader-actions">
        {index !== null && <>
          <button type="button" className="hf-reader-locate" onClick={() => locate(index)}>{copy.locate(index + 1)}</button>
          <button type="button" className="hf-reader-inline" aria-expanded={open}
            onClick={() => setExpanded(open ? "" : key)}>{open ? copy.collapse : copy.expand}</button>
        </>}
        <button type="button" onClick={() => copyText(candidate.text)}>{copy.copy}</button>
        <button type="button" onClick={() => boundListingId ? onAddChecklist(candidate) : toast(copy.bind)}>{copy.add}</button>
      </div>
      {index !== null && open && <div className="hf-reader-inline hf-reader-source">{segments[index]}</div>}
    </>;
  }
  function promiseCard({ item, index }: typeof promises[number]) {
    const question = item.suggestedQuestion || copy.confirm(item.topic);
    return <article key={item.id} data-status={item.status}>
      <h4><span className="contract-badge">{desk.status[item.status]}</span> {item.topic}</h4>
      <p>{copy.record} · {item.expectedFromListing}</p>
      {index === null ? <p>{copy.missing}</p> : <p className="hf-reader-excerpt">{copy.excerpt} · {clauses[index].text}</p>}
      <p>{copy.explain} · {item.detail}</p>
      {actions(index, { id: "reconcile-" + item.id, category: "manual", source: "manual", text: question }, item.id)}
    </article>;
  }
  return <div className="hf-contract-split">
    <div className="hf-reader-original">
      <h3>{copy.original} · {clauses.length}</h3>
      <div className="hf-reader-source" ref={source}>{segments}</div>
    </div>
    <div className="hf-reader-cards">
      {boundListingId && <>
        <h3>{desk.reconcile}</h3><p className="hf-muted text-sm">{desk.localOnly}</p>
        {!promises.length && <p>{desk.noRecorded}</p>}
        {promises.filter(p => p.item.status === "conflict").map(promiseCard)}
        {promises.filter(p => p.item.status === "unmentioned").map(promiseCard)}
        {!!aligned.length && <details><summary>{copy.aligned(aligned.length)}</summary>{aligned.map(promiseCard)}</details>}
      </>}
      <h3>{copy.risks}</h3>
      {findings.filter(f => levelFilter === "all" || f.priority === levelFilter).map(f => {
        const meta = getContractRuleMeta(f.riskId);
        const key = f.clauseId + f.riskId;
        return <article data-risk={f.priority} key={key}>
          <h4><span className="contract-badge" data-risk={f.priority}>{desk.icons[f.priority]} {local.riskLevelLabels[f.priority]}</span> {meta.title}
            {meta.source === "community" && <span className="contract-badge hf-community">{desk.community}</span>}</h4>
          <p>{f.ruleReason}</p>
          <p>{local.matchedPhrasesLabel} · {f.matchedPhrases.join(" / ")}</p>
          <p className="hf-muted">{local.legalBasisLabel} · {resolveLegalBasisForFinding(f).map(b => b.title).join(" / ") || local.noLegalBasis}</p>
          {actions(f.clauseIndex, { id: f.riskId, category: "rule", source: "rule", text: meta.suggestedQuestion }, key)}
        </article>;
      })}
    </div>
    <details className="hf-reader-inline"><summary>{desk.segments(clauses.length)}</summary>
      <div className="hf-reader-source">{segments}</div>
    </details>
  </div>;
}
