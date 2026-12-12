import { vaultCopy as copy } from "@/content/zh-cn";
import { buildAiDecisionBrief } from "@/lib/ai/decision-context-export";
import { applyAiReviewPatch, parseAiReviewPatch } from "@/lib/ai/review-patch-import";
import { importBundleRows, previewBundle } from "@/lib/intake/bundle-merge";
import { parseImportBundle } from "@/lib/intake/import-bundle-parser";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { redactForExternalAi } from "@/lib/privacy/ai-out-redact";
import {
  isVaultProposalName, VAULT_CONTEXT, VAULT_FILE_LIMIT, VAULT_MANIFEST,
  type VaultContext, type VaultDirectoryHandle, type VaultInboxItem, type VaultManifest,
} from "@/types/local-vault";

type PickerWindow = Window & {
  showDirectoryPicker(options: { mode: "readwrite" }): Promise<FileSystemDirectoryHandle>;
};

export function isLocalVaultSupported() {
  return typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";
}

export async function pickLocalVault(): Promise<VaultDirectoryHandle> {
  if (!isLocalVaultSupported()) throw new Error(copy.unsupported);
  return (window as unknown as PickerWindow).showDirectoryPicker({ mode: "readwrite" });
}

function requireProposal(name: string) {
  if (!isVaultProposalName(name)) throw new Error(copy.invalid);
}

async function write(folder: VaultDirectoryHandle, name: string, text: string) {
  const file = await folder.getFileHandle(name, { create: true });
  const stream = await file.createWritable();
  await stream.write(text);
  await stream.close();
}

export async function syncLocalVault(root: VaultDirectoryHandle, options: { limit?: number } = {}) {
  const ids = getAllClientListings().filter(l => l.status !== "rejected").map(l => l.id);
  const brief = await buildAiDecisionBrief(ids, { limit: options.limit ?? ids.length });
  const syncedAt = new Date().toISOString();
  const context: VaultContext = {
    format: "housefolio-ai-context", contextVersion: 1, syncedAt, listings: brief.context.listings,
  };
  // The brief already substitutes local names, handles and private profiles. Scan the
  // projected strings again at the file boundary, without ever serializing store rows.
  let redactionHits = brief.redactedSummary.hitCount;
  const serialized = JSON.stringify(context, (key, value) => {
    if (typeof value !== "string" || key === "syncedAt" || key === "date") return value;
    const masked = redactForExternalAi(value);
    redactionHits += masked.hitCount;
    return masked.text;
  }, 2);
  const manifest: VaultManifest = {
    format: "housefolio-local-vault", vaultVersion: 1, syncedAt, listingCount: context.listings.length,
    omittedCount: brief.omittedCount, redactionHits, privacyNotice: copy.privacy,
  };
  await root.getDirectoryHandle("inbox", { create: true });
  await root.getDirectoryHandle("processed", { create: true });
  await write(root, VAULT_CONTEXT, serialized);
  await write(root, VAULT_MANIFEST, JSON.stringify(manifest, null, 2));
  return manifest;
}

export async function listVaultInbox(root: VaultDirectoryHandle) {
  const inbox = await root.getDirectoryHandle("inbox", { create: true });
  const entries: VaultInboxItem[] = [];
  for await (const [name, handle] of inbox.entries()) {
    if (handle.kind !== "file" || !isVaultProposalName(name)) continue;
    const file = await (await inbox.getFileHandle(name)).getFile();
    entries.push({ name, size: file.size, kind: name.startsWith("bundle-") ? "bundle" : "patch" });
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

async function read(root: VaultDirectoryHandle, name: string) {
  requireProposal(name);
  const inbox = await root.getDirectoryHandle("inbox");
  const file = await (await inbox.getFileHandle(name)).getFile();
  if (file.size > VAULT_FILE_LIMIT) throw new Error(copy.large);
  return file.text();
}

function preview(name: string, text: string) {
  if (name.startsWith("bundle-")) {
    const rows = previewBundle(parseImportBundle(JSON.parse(text)));
    return { name, text, kind: "bundle" as const, rows };
  }
  const rows = parseAiReviewPatch(text);
  return { name, text, kind: "patch" as const, rows };
}

export type VaultPreview = ReturnType<typeof preview>;

export async function previewVaultProposal(root: VaultDirectoryHandle, name: string) {
  const text = await read(root, name);
  try { return preview(name, text); }
  catch { throw new Error(copy.invalid); }
}

function targets(proposal: VaultPreview) {
  return JSON.stringify(proposal.kind === "bundle"
    ? proposal.rows.map(r => [r.action, r.match?.target.id, r.change?.before, r.change?.after])
    : proposal.rows.map(r => [r.status, r.status === "ready" && r.listingId]));
}

async function processedFolder(root: VaultDirectoryHandle, name: string) {
  const processed = await root.getDirectoryHandle("processed", { create: true });
  for await (const [entry] of processed.entries()) {
    if (entry.toLowerCase() === name.toLowerCase()) throw new Error(copy.reviewed);
  }
  return processed;
}

async function archive(root: VaultDirectoryHandle, processed: VaultDirectoryHandle, name: string, text: string) {
  await write(processed, name, text);
  if (await read(root, name) !== text) throw new Error(copy.changed);
  await (await root.getDirectoryHandle("inbox")).removeEntry(name);
}

export async function ignoreVaultProposal(root: VaultDirectoryHandle, name: string) {
  const text = await read(root, name);
  await archive(root, await processedFolder(root, name), name, text);
}

// Only the explicit confirmation calls this function. Rebuild from the file so a
// stale preview can never apply a different proposal or silently retarget a card.
export async function confirmVaultProposal(root: VaultDirectoryHandle, reviewed: VaultPreview) {
  const { name } = reviewed;
  requireProposal(name);
  const processed = await processedFolder(root, name);
  const text = await read(root, name);
  if (text !== reviewed.text) throw new Error(copy.changed);
  const latest = preview(name, text);
  if (targets(latest) !== targets(reviewed)) throw new Error(copy.changed);
  const added = latest.kind === "bundle"
    ? (await importBundleRows(latest.rows)).completed
    : applyAiReviewPatch(text).added;
  try { await archive(root, processed, name, text); }
  catch { throw new Error(copy.archive); }
  return { kind: latest.kind, added, skipped: latest.rows.length - added };
}
