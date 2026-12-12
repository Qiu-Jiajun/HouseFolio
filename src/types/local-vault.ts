/// <reference lib="dom.asynciterable" />

import type { AiDecisionEntry } from "./ai-workspace-context";

export const VAULT_FILE_LIMIT = 5 * 1024 * 1024;
export const VAULT_MANIFEST = "housefolio-vault.json";
export const VAULT_CONTEXT = "workspace-context.json";
export function isVaultProposalName(name: string) {
  return /^(bundle|patch)-[a-zA-Z0-9][a-zA-Z0-9_-]*\.json$/.test(name);
}

export type VaultManifest = {
  format: "housefolio-local-vault";
  vaultVersion: 1;
  syncedAt: string;
  listingCount: number;
  omittedCount: number;
  redactionHits: number;
  privacyNotice: string;
};

export type VaultContext = {
  format: "housefolio-ai-context";
  contextVersion: 1;
  syncedAt: string;
  listings: AiDecisionEntry[];
};

export type VaultInboxItem = { name: string; kind: "bundle" | "patch"; size: number };

export interface VaultFileHandle {
  getFile(): Promise<{ size: number; text(): Promise<string> }>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}

export interface VaultDirectoryHandle {
  readonly name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<VaultDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<VaultFileHandle>;
  entries(): AsyncIterable<[string, { kind: string }]>;
  removeEntry(name: string): Promise<void>;
}
