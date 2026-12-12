"use client";
import { packCopy } from "@/content/zh-cn";
import { COMMUNITY_CONTRACT_RULE_PACKS } from "@/lib/packs/contract-rule-pack";

import { byokHeaders } from "@/lib/local-store/byok-credentials";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";

import { VisionRedactionModal } from "./vision-redaction-modal";
import { visionPanelCopy, quickPasteIntakeCopy } from "@/content/zh-cn";
import { ContractChecklistBuilder } from "@/components/contract-checklist-builder";
import { useSearchParams } from "next/navigation";
import { useToast } from "./ui/toast";
import { KeyTag } from "./ui/key-tag";
import { ConfirmDialog } from "./confirm-dialog";
import { loadLocalListings } from "@/lib/local-store/listings";
import { getListingViewingRecord } from "@/lib/local-store/listing-viewing-records";
import { getListingTagMap } from "@/lib/local-store/listing-tags";
import { createVersionedSnapshotStore } from "@/lib/keytag/versioned-snapshot";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getListingContractReview, saveListingContractReview, deleteListingContractReview } from "@/lib/local-store/listing-contract-reviews";
import { findMissingClauses } from "@/lib/contract/missing-clauses";
import { reconcileContractWithListing, splitVerbalPromises } from "@/lib/contract/promise-reconciliation";
import { contractRiskRules, getContractRuleMeta } from "@/lib/contract/risk-rules";
import type { ContractRiskPriority } from "@/lib/contract/types";
import { contractDeskCopy as desk, zhCN, contractUpgradeCopy } from "@/content/zh-cn";
import { extractContractDocument } from "@/lib/contract/document-extract";
import { ContractReviewAiConfirmationPanel } from "@/components/contract-review-ai-confirmation-panel";
import { ContractReviewAiExplanationPanel } from "@/components/contract-review-ai-explanation-panel";
import { contractReviewCopy } from "@/content/zh-cn";
import {
  buildContractReviewFullRedactedAiInput,
  type ContractReviewFullRedactedAiInput,
} from "@/lib/contract/ai-safe-input";
import { segmentContractClauses } from "@/lib/contract/clause-segmentation";
import {
  resolveLegalBasisForFinding,
  resolveLegalBasisForFindings,
} from "@/lib/contract/legal-basis-resolver";
import { buildContractReviewModel } from "@/lib/contract/review-model";
import { matchContractRisks } from "@/lib/contract/risk-matcher";
import {
  CONTRACT_REVIEW_FULL_REDACTED_EXPLANATION_OUTPUT_VERSION,
  type ContractReviewFullRedactedExplanationOutput,
} from "@/types/ai-contract-review-explanation";

type AiStatus = "idle" | "preview-ready" | "submitting" | "success" | "safe-error";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isRiskLevel(value: unknown) {
  return ["high", "medium", "low"].includes(String(value));
}

function isContractReviewFullRedactedExplanationOutput(
  value: unknown,
): value is ContractReviewFullRedactedExplanationOutput {
  if (!isRecord(value)) {
    return false;
  }

  if (
    value.outputVersion !==
      CONTRACT_REVIEW_FULL_REDACTED_EXPLANATION_OUTPUT_VERSION ||
    typeof value.summaryZh !== "string" ||
    typeof value.disclaimerZh !== "string" ||
    !Array.isArray(value.ruleSignalExplanations) ||
    !Array.isArray(value.supplementalAttentionItems)
  ) {
    return false;
  }

  const validRuleSignalExplanations =
    value.ruleSignalExplanations.every((finding) => {
      if (!isRecord(finding)) {
        return false;
      }

      return (
        typeof finding.riskId === "string" &&
        typeof finding.clauseId === "string" &&
        isRiskLevel(finding.riskLevel) &&
        typeof finding.titleZh === "string" &&
        typeof finding.explanationZh === "string" &&
        isStringArray(finding.legalBasisNotesZh) &&
        isStringArray(finding.preSigningQuestionsZh) &&
        isStringArray(finding.suggestedClauseDirectionsZh) &&
        typeof finding.negotiationScriptZh === "string" &&
        typeof finding.needsFurtherConfirmation === "boolean"
      );
    });

  if (!validRuleSignalExplanations) {
    return false;
  }

  return value.supplementalAttentionItems.every((attention) => {
    if (!isRecord(attention)) {
      return false;
    }

    return (
      [
        "建议重点核对",
        "信息不足",
        "存在歧义",
        "建议补充约定",
      ].includes(String(attention.attentionType)) &&
      isStringArray(attention.relatedClauseIds) &&
      typeof attention.titleZh === "string" &&
      typeof attention.explanationZh === "string" &&
      isStringArray(attention.preSigningQuestionsZh) &&
      isStringArray(attention.suggestedClauseDirectionsZh) &&
      typeof attention.negotiationScriptZh === "string" &&
      attention.needsFurtherConfirmation === true
    );
  });
}

async function readSafeRouteError(response: Response) {
  try {
    const body: unknown = await response.json();

    if (isRecord(body) && typeof body.error === "string") {
      return body.error;
    }
  } catch {
    return contractReviewCopy.aiStates.safeErrorFallback;
  }

  return contractReviewCopy.aiStates.safeErrorFallback;
}

function readLocalContext() {
  const listings = loadLocalListings();
  return { listings, tags: getListingTagMap(listings) };
}
const store = createVersionedSnapshotStore(readLocalContext, subscribeToListingChanges);
const levels = ["high", "medium", "low"] as const;

export function ContractReviewPanel() {
  const search = useSearchParams();
  const target = search.get("listingId") ?? "";
  const local = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const listing = local?.listings.find(item => item.id === target);
  const tag = listing && local?.tags.get(listing.id);
  const record = listing ? getListingViewingRecord(listing.id) : null;
  const archived = listing ? getListingContractReview(listing.id) : null;
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [level, setLevel] = useState<ContractRiskPriority | "all">("all");
  function selectListing(id: string) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("listingId", id); else url.searchParams.delete("listingId");
    window.history.replaceState(null, "", url);
  }
  const revision = useRef(0);
  const [fileMessage, setFileMessage] = useState("");
  const [visionOpen, setVisionOpen] = useState(false);
  const [contractText, setContractText] = useState("");
  const [aiPreviewInput, setAiPreviewInput] =
    useState<ContractReviewFullRedactedAiInput | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatus>("idle");
  const [providerLabel, setProviderLabel] = useState("");
  const [aiOutput, setAiOutput] =
    useState<ContractReviewFullRedactedExplanationOutput | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiConfirmationVisible, setAiConfirmationVisible] = useState(false);

  const segments = useMemo(
    () => segmentContractClauses(contractText),
    [contractText],
  );

  const findings = useMemo(() => matchContractRisks(segments), [segments]);

  const resolvedLegalBasisEntries = useMemo(
    () => resolveLegalBasisForFindings(findings),
    [findings],
  );

  const reviewModel = useMemo(
    () =>
      buildContractReviewModel({
        clauses: segments,
        findings,
        resolvedLegalBasisEntries,
      }),
    [findings, resolvedLegalBasisEntries, segments],
  );

  const localRiskRows = useMemo(
    () =>
      findings.map((finding) => ({
        finding,
        legalBases: resolveLegalBasisForFinding(finding),
      })),
    [findings],
  );

  const hasText = contractText.trim().length > 0;
  const reconciliation = listing && hasText ? reconcileContractWithListing(contractText, listing, record) : [];
  const counts = {high: 0, medium: 0, low: 0};
  for (const finding of findings) counts[finding.priority]++;
  function saveArchive() {
    if (!listing || !hasText) return;
    saveListingContractReview({ listingId:listing.id, reviewedAt:new Date().toISOString(), clauseCount:segments.length,
      highCount:counts.high, mediumCount:counts.medium, lowCount:counts.low,
      findings: findings.map(({riskId, priority, clauseIndex, matchedPhrases}) => ({riskId, priority, clauseIndex, matchedPhrases:[...matchedPhrases]})),
      missingClauseIds: findMissingClauses(contractText).map(item => item.id),
      reconciliationSummary: reconciliation.map(({topic, status, detail}) => ({topic, status, detail})),
    });
  }
  const isSubmitting = aiStatus === "submitting";
  const riskLevelLabels = contractReviewCopy.localRisk.riskLevelLabels;

  function clearAiSessionState() {
    setAiPreviewInput(null);
    setAiOutput(null);
    setAiError(null);
    setAiConfirmationVisible(false);
    setAiStatus("idle");
  }

  function handleContractTextChange(value: string) {
    revision.current++;
    setFileMessage("");
    setContractText(value);
    clearAiSessionState();
  }

  function handleClearContractText() {
    handleContractTextChange("");
  }

  async function importFile(file: File) {
    const request = ++revision.current;
    clearAiSessionState();
    setFileMessage(contractUpgradeCopy.loading);
    try {
      const text = await extractContractDocument(file);
      if (revision.current === request) handleContractTextChange(text);
    } catch (error) {
      if (revision.current === request) setFileMessage(error instanceof Error ? error.message : contractUpgradeCopy.empty);
    }
  }

  function handlePreviewAiInput() {
    if (!hasText || isSubmitting) {
      return;
    }

    try {
      const nextPreviewInput =
        buildContractReviewFullRedactedAiInput(reviewModel);

      setAiPreviewInput(nextPreviewInput);
      setAiOutput(null);
      setAiError(null);
      setAiConfirmationVisible(true);
      setAiStatus("preview-ready");
    } catch {
      setAiPreviewInput(null);
      setAiOutput(null);
      setAiError(contractReviewCopy.aiStates.previewBuildError);
      setAiConfirmationVisible(false);
      setAiStatus("safe-error");
    }
  }

  function handleCancelAiPreview() {
    setAiPreviewInput(null);
    setAiError(null);
    setAiConfirmationVisible(false);
    setAiStatus("idle");
  }

  function handleClearAiOutput() {
    clearAiSessionState();
  }

  async function handleConfirmAiGeneration() {
    if (!aiPreviewInput || isSubmitting) {
      return;
    }

    const submittedRevision = revision.current;
    setAiStatus("submitting");
    setAiError(null);

    try {
      const response = await fetch("/api/ai/contract-review-explanation", {
        method: "POST",
        mode: "same-origin", redirect: "error", headers: byokHeaders("text"),
        body: JSON.stringify(aiPreviewInput),
      });

      if (revision.current !== submittedRevision) return;
      if (!response.ok) {
        const message = await readSafeRouteError(response);
        if (revision.current !== submittedRevision) return;
        setAiError(message);
        setAiStatus("safe-error");
        return;
      }

      const body: unknown = await response.json();
      if (revision.current !== submittedRevision) return;

      if (!isContractReviewFullRedactedExplanationOutput(body)) {
        setAiError(contractReviewCopy.aiStates.invalidResponseError);
        setAiStatus("safe-error");
        return;
      }

      const provider = response.headers.get("X-HouseFolio-AI");
      setProviderLabel(provider === "mock" ? contractUpgradeCopy.mockProvider : provider ?? "");
      setAiOutput(body);
      setAiPreviewInput(null);
      setAiConfirmationVisible(false);
      setAiStatus("success");
    } catch {
      if (revision.current !== submittedRevision) return;
      setAiError(contractReviewCopy.aiStates.safeErrorFallback);
      setAiStatus("safe-error");
    }
  }

  return <div className="contract-desk">
    <section className="contract-stage">
      <h2>{desk.input}</h2>
      <label className="grid gap-1 max-w-lg">{contractUpgradeCopy.listing}
        <select className="hf-field" value={listing?.id ?? ""} onChange={e => selectListing(e.target.value)}>
          <option value="">{contractUpgradeCopy.pick}</option>
          {local?.listings.map(l => <option key={l.id} value={l.id}>#{local.tags.get(l.id)?.label} {l.title}</option>)}
        </select>
      </label>
      {listing && <p className="flex flex-wrap gap-2 items-center">{tag && <KeyTag tag={tag} small />}
        <strong>{listing.title}</strong>{[listing.rent !== undefined && desk.rent(listing.rent),
          listing.paymentCycle && zhCN.rentalTerms.options.paymentCycle[listing.paymentCycle],
          listing.utilityType && zhCN.rentalTerms.options.utilityType[listing.utilityType],
          desk.promises(splitVerbalPromises(record).length)].filter(Boolean).join(" · ")}</p>}
      {archived && <aside className="contract-archive" aria-label={desk.archived}>
        <h3>{desk.archived}</h3><time dateTime={archived.reviewedAt}>{new Date(archived.reviewedAt).toLocaleString("zh-CN")}</time>
        <p>{desk.counts(archived.highCount, archived.mediumCount, archived.lowCount)}</p>
        <p>{[...new Set(archived.findings.map(f => getContractRuleMeta(f.riskId).title))].join(" · ") || contractReviewCopy.localRisk.emptyTitle}</p>
        {!!archived.missingClauseIds.length && <p>{contractUpgradeCopy.missingTitle} · {archived.missingClauseIds.map(id =>
          contractUpgradeCopy.missing[id as keyof typeof contractUpgradeCopy.missing]).join(" / ")}</p>}
        <p>{desk.conflicts(archived.reconciliationSummary.filter(r => r.status === "conflict").map(r => r.topic))}</p>
        <button className="hf-button" onClick={() => setConfirmDelete(true)}>{desk.delete}</button>
        <ConfirmDialog isOpen={confirmDelete} title={desk.delete} description={desk.deleteHint} confirmLabel={desk.delete}
          cancelLabel={contractUpgradeCopy.clearConfirmCancel} onCancel={() => setConfirmDelete(false)} onConfirm={() => {
            deleteListingContractReview(archived.listingId); setConfirmDelete(false); toast(desk.deleted);
          }} />
      </aside>}
      <div className="contract-source-grid"><label>{contractReviewCopy.input.label}
        <textarea className="hf-field block mt-2 w-full" rows={7} value={contractText}
          onChange={e => handleContractTextChange(e.target.value)} placeholder={contractReviewCopy.input.placeholder} /></label>
        <div className="space-y-3"><label className="block">{contractUpgradeCopy.upload}
          <input type="file" className="block max-w-full mt-2 text-sm" accept=".txt,.md,.docx,.pdf"
            onChange={e => {const file=e.target.files?.[0]; e.target.value=""; if(file) void importFile(file);}} /></label>
          <button type="button" className="hf-button min-h-11" onClick={()=>setVisionOpen(true)}>{visionPanelCopy.contract}</button>
          <VisionRedactionModal open={visionOpen} mode="contract" onClose={()=>setVisionOpen(false)}
            onContractExtracted={({extractedText,isMock,truncated})=>{
              handleContractTextChange([contractText.trimEnd(),extractedText].filter(Boolean).join("\n\n"));
              setFileMessage([visionPanelCopy.contractProof, truncated && visionPanelCopy.truncated, isMock && quickPasteIntakeCopy.mock].filter(Boolean).join(" · "));
            }}/>
          <p className="hf-muted">{contractUpgradeCopy.supported}</p>{fileMessage && <p role="status">{fileMessage}</p>}
          <button type="button" className="hf-button" disabled={!hasText} onClick={handleClearContractText}>{contractReviewCopy.input.clear}</button>
        </div>
      </div>
      {hasText && <details><summary>{desk.segments(segments.length)}</summary>
        {segments.map(segment => <p className="whitespace-pre-wrap py-2" key={segment.id}><strong>{segment.title}</strong><br/>{segment.text}</p>)}</details>}
    </section>
    <section className="contract-stage"><h2>{desk.local}</h2><div className="hf-community-count">
      <strong>{packCopy.ruleCount(contractRiskRules.length, COMMUNITY_CONTRACT_RULE_PACKS.length)}</strong>
      <span>{packCopy.checked} {COMMUNITY_CONTRACT_RULE_PACKS.map(r => r.lastVerifiedAt).sort()[0]}</span>
      <p className="hf-muted">{packCopy.legal}</p>
    </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={desk.filter}>
        {(["all", ...levels] as const).map(l => <button key={l} className="hf-button" data-risk={l} aria-pressed={level === l}
          onClick={() => setLevel(l)}>{l === "all" ? desk.all : desk.icons[l] + " " + riskLevelLabels[l]} {l === "all" ? findings.length : counts[l]}</button>)}
      </div>
      {hasText && !findings.length && <p>{contractReviewCopy.localRisk.emptyDescription}</p>}
      {localRiskRows.filter(({finding}) => level === "all" || finding.priority === level).map(({finding:f, legalBases}) =>
        <details className="contract-risk" data-risk={f.priority} key={f.clauseId + f.riskId}>
          <summary><span className="contract-badge" data-risk={f.priority}>{desk.icons[f.priority]} {riskLevelLabels[f.priority]}</span>
            <strong>{getContractRuleMeta(f.riskId).title}
              {getContractRuleMeta(f.riskId).source === "community" && <span className="contract-badge hf-community">{desk.community}</span>}
            </strong><small>{desk.clause(f.clauseIndex + 1)}</small></summary>
          <p>{f.ruleReason}</p><p>{contractReviewCopy.localRisk.legalBasisLabel} · {legalBases.map(b => b.title).join(" / ") || contractReviewCopy.localRisk.noLegalBasis}</p>
          <p>{contractReviewCopy.localRisk.matchedPhrasesLabel} · {f.matchedPhrases.join(" / ")}</p><p>{getContractRuleMeta(f.riskId).suggestedQuestion}</p>
        </details>)}
      {hasText && listing && <><h3>{desk.reconcile}</h3><p className="hf-muted">{desk.localOnly}</p>
        {reconciliation.length ? <ul>{reconciliation.map(item => <li className="contract-check-line" key={item.id}>
          <strong data-status={item.status}>{desk.status[item.status]}</strong> · {item.topic} · {item.expectedFromListing}<br/>{item.detail}</li>)}</ul> : <p>{desk.noRecorded}</p>}
        <button className="hf-button hf-button-primary" onClick={() => {try { saveArchive(); toast(desk.saved); } catch {toast(contractUpgradeCopy.failed);}}}>{desk.save}</button>
      </>}
    </section>
    <section className="contract-stage" aria-busy={isSubmitting}><h2>{desk.ai}</h2>
      <p className="hf-muted">{contractReviewCopy.localRisk.previewHelper}</p>
      <button className="hf-button" type="button" disabled={!hasText || isSubmitting} onClick={handlePreviewAiInput}>{contractReviewCopy.localRisk.previewAction}</button>
      {aiError && !aiConfirmationVisible && <p role="alert">{aiError}</p>}
      {aiConfirmationVisible && aiPreviewInput && <ContractReviewAiConfirmationPanel input={aiPreviewInput} error={aiError}
        isSubmitting={isSubmitting} onBackToEdit={handleCancelAiPreview} onCancel={handleCancelAiPreview} onConfirm={handleConfirmAiGeneration}/>}
      {aiOutput && <>{providerLabel && <p>{contractUpgradeCopy.explainedBy}{providerLabel}</p>}
        <ContractReviewAiExplanationPanel output={aiOutput} onClear={handleClearAiOutput} onRegenerate={handlePreviewAiInput}/></>}
    </section>
    {hasText ? <ContractChecklistBuilder key={(listing?.id ?? "") + ":" + contractText} text={contractText} findings={findings} ai={aiOutput}
      listings={local?.listings ?? []} selectedListingId={listing?.id ?? ""} onSelectListing={selectListing} onArchive={saveArchive}
      listingLabel={listing && [tag && "#" + tag.label, listing.title].filter(Boolean).join(" ")} reconciliation={reconciliation}
      riskSummary={desk.counts(counts.high, counts.medium, counts.low)}/> : <section className="contract-stage"><h2>{desk.checklist}</h2><p>{desk.waiting}</p></section>}
  </div>;
}
