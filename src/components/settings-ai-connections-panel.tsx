"use client";

import { useEffect, useRef, useState } from "react";
import { aiPatchCopy, describeClaimChange, vaultCopy as copy } from "@/content/zh-cn";
import {
  confirmVaultProposal, ignoreVaultProposal, isLocalVaultSupported, listVaultInbox, pickLocalVault,
  previewVaultProposal, syncLocalVault, type VaultPreview,
} from "@/lib/vault/local-vault-mirror";
import { VAULT_FILE_LIMIT, type VaultDirectoryHandle, type VaultInboxItem } from "@/types/local-vault";
import { AiDecisionBridge } from "./ai-decision-bridge-modal";

function ProposalDetails({ proposal }: { proposal: VaultPreview }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <>
    <h3 ref={heading} tabIndex={-1}>{copy.review[proposal.kind]}</h3>
    <p className="hf-muted">{copy.reviewHint[proposal.kind]}</p>
    <ul className="hf-connect-preview">
      {proposal.kind === "bundle" ? proposal.rows.map(({ input, action, match, change, listing }, i) =>
        <li key={i}>
          <span>{copy.action[action]}</span>
          <strong>{input.title}</strong>
          {match && <p>{copy.match(match.target.title, match.kind === "strong")}</p>}
          <p>{[listing.district, listing.layout, listing.area && listing.area + " ㎡",
            listing.rent && copy.rent(listing.rent)].filter(Boolean).join(" · ")}</p>
          {change && describeClaimChange(change).map(line => <p key={line}>{line}</p>)}
          {input.notes && <p>{input.notes}</p>}
          {input.verbalPromises && <p>{input.verbalPromises}</p>}
          {input.surroundingNotes && <p>{input.surroundingNotes}</p>}
          {input.precheckAnnotations?.map((card, index) => <p key={index}>{card.title} {card.detail}</p>)}
        </li>) : proposal.rows.map(row =>
        <li key={row.index}>
          <span>{aiPatchCopy.status[row.status]}</span>
          <strong>{row.tag} {row.title}</strong>
          {row.status === "ready" && <>
            <p>{aiPatchCopy.kind[row.annotation.kind ?? "clue"]} · {row.annotation.modelLabel}</p>
            <p>{row.annotation.detail}</p>
            {row.annotation.suggestedQuestion && <p>{row.annotation.suggestedQuestion}</p>}
            {row.annotation.references?.map((ref, i) => <p key={i}>{ref}</p>)}
          </>}
        </li>)}
    </ul>
  </>;
}

export function SettingsAiConnectionsPanel() {
  const [supported, setSupported] = useState<boolean>();
  const [root, setRoot] = useState<VaultDirectoryHandle>();
  const [items, setItems] = useState<VaultInboxItem[]>([]);
  const [preview, setPreview] = useState<VaultPreview>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try { await action(); }
    catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") setNotice(copy.cancelled);
      else {
        const known = [copy.invalid, copy.large, copy.changed, copy.reviewed, copy.archive, copy.unsupported];
        setError(e instanceof Error ? known.find(message => message === e.message) ?? copy.failed : copy.failed);
        setPreview(undefined);
      }
    } finally { setBusy(false); }
  }

  function clearSelection() {
    setPreview(undefined);
    setError("");
    setNotice("");
  }

  async function connect() {
    const folder = await pickLocalVault();
    const files = await listVaultInbox(folder);
    setRoot(folder);
    setItems(files);
    setNotice(copy.connectedHint);
  }

  async function review(folder: VaultDirectoryHandle, name: string, reviewed?: VaultPreview) {
    if (reviewed) {
      const result = await confirmVaultProposal(folder, reviewed);
      setNotice(copy.saved(result.kind, result.added, result.skipped));
    } else {
      await ignoreVaultProposal(folder, name);
      setNotice(copy.ignored);
    }
    setPreview(undefined);
    setItems(current => current.filter(file => file.name !== name));
  }

  return <details id="ai-connect" className="hf-panel hf-connect scroll-mt-20"
    onToggle={event => { if (event.currentTarget.open) setSupported(isLocalVaultSupported()); }}>
    <summary>
      <span className="hf-connect-icon" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path d="M8 14h8m-3-3 3 3-3 3" />
        </svg>
      </span>
      <span><strong className="text-xl font-semibold">{copy.title}</strong>
        <span className="hf-muted block">{root ? copy.connected(root.name) : copy.subtitle}</span>
      </span>
    </summary>

    <div className="hf-connect-body" aria-busy={busy}>
      {supported === false && <div className="hf-connect-fallback">
        <h3>{copy.unsupported}</h3>
        <p>{copy.fallback}</p>
        <AiDecisionBridge mode="portfolio" initialIds={[]} />
      </div>}
      {supported && <>
        <div className="hf-connect-head">
          <div>
            <h3>{copy.workspace}</h3>
            <p className="hf-muted">{copy.privacy} {copy.session}</p>
          </div>
          <div className="hf-connect-actions">
            {!root ? <button type="button" className="hf-button hf-button-primary" disabled={busy}
              onClick={() => perform(connect)}>{copy.connect}</button> : <>
              <button type="button" className="hf-button hf-button-primary" disabled={busy}
                onClick={() => perform(async () => {
                  setPreview(undefined);
                  const result = await syncLocalVault(root);
                  setNotice(copy.synced(result.listingCount, result.redactionHits));
                })}>{copy.sync}</button>
              <button type="button" className="hf-button" disabled={busy} onClick={() => {
                clearSelection();
                setItems([]);
                setRoot(undefined);
              }}>{copy.disconnect}</button>
            </>}
          </div>
        </div>
        <p role="status" className="hf-connect-notice">{busy ? copy.busy : notice}</p>
        {error && <p role="alert">{error}</p>}
        {root && <section aria-label={copy.inbox} className="hf-connect-inbox">
          {preview ? <>
            <ProposalDetails proposal={preview} />
            <div className="hf-connect-actions">
              <button type="button" className="hf-button hf-button-primary"
                disabled={busy || (preview.kind === "patch" && !preview.rows.some(row => row.status === "ready"))}
                onClick={() => perform(() => review(root, preview.name, preview))}>{copy.confirm[preview.kind]}</button>
              <button type="button" className="hf-button" disabled={busy} onClick={clearSelection}>{copy.back}</button>
            </div>
          </> : <>
            <div className="hf-connect-head">
              <h3>{copy.inbox} <span>{items.length}</span></h3>
              <button type="button" className="hf-button" disabled={busy} onClick={() => perform(async () => {
                setItems(await listVaultInbox(root));
                setNotice(copy.refreshed);
              })}>{copy.refresh}</button>
            </div>
            <p className="hf-muted">{items.length ? copy.waiting : copy.empty}</p>
            <ul>
              {items.map(file => <li className="hf-connect-file" key={file.name}>
                <div><strong>{copy.kind[file.kind]}</strong>
                  <p className="hf-muted">{file.name}</p>
                  {file.size > VAULT_FILE_LIMIT && <p>{copy.large}</p>}
                </div>
                <div className="hf-connect-actions">
                  <button type="button" className="hf-button" disabled={busy || file.size > VAULT_FILE_LIMIT}
                    onClick={() => perform(async () => setPreview(await previewVaultProposal(root, file.name)))}>{copy.preview}</button>
                  <button type="button" className="hf-button" disabled={busy || file.size > VAULT_FILE_LIMIT}
                    onClick={() => perform(() => review(root, file.name))}>{copy.ignore}</button>
                </div>
              </li>)}
            </ul>
          </>}
        </section>}
        <details className="hf-connect-help">
          <summary>{copy.guide}</summary>
          <p>{copy.instructions}</p>
          <code>{copy.command}</code>
          <p>{copy.reviewFlow}</p>
        </details>
      </>}
    </div>
  </details>;
}
