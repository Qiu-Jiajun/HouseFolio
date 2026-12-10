import { randomInt } from "node:crypto";
import { syncCopy } from "@/content/zh-cn";
import { isE2eeEnvelopeBytes } from "./e2ee-crypto";

export const TTL_MS = 10 * 60_000;
export const MAX_PAYLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_ENTRIES = 20;
export const MAX_TOTAL_BYTES = 80 * 1024 * 1024;
export const MAX_DOWNLOADS = 3;

type Drop = { bytes: Uint8Array<ArrayBuffer>; expiresAt: number; remaining: number; timer: NodeJS.Timeout };
const drops = new Map<string, Drop>();

export function deleteRelayDrop(code: string) {
  const drop = drops.get(code);
  if (!drop) return false;
  clearTimeout(drop.timer);
  return drops.delete(code);
}

function prune(now: number) {
  for (const [code, drop] of drops) if (drop.expiresAt <= now) deleteRelayDrop(code);
}

export function createRelayDrop(bytes: Uint8Array, now = Date.now()) {
  if (!isE2eeEnvelopeBytes(bytes)) throw new Error(syncCopy.invalidEnvelope);
  if (bytes.length > MAX_PAYLOAD_BYTES) throw new Error(syncCopy.tooLarge);
  prune(now);
  let total = bytes.length;
  for (const drop of drops.values()) total += drop.bytes.length;
  if (drops.size >= MAX_ENTRIES || total > MAX_TOTAL_BYTES) throw new Error(syncCopy.capacity);
  let code: string;
  do { code = String(randomInt(100000, 1000000)); } while (drops.has(code));
  const expiresAt = now + TTL_MS;
  const timer = setTimeout(() => deleteRelayDrop(code), TTL_MS);
  timer.unref();
  drops.set(code, { bytes: bytes.slice(), expiresAt, remaining: MAX_DOWNLOADS, timer });
  return { code, expiresAt, sizeBytes: bytes.length, maxDownloads: MAX_DOWNLOADS };
}

export function takeRelayDrop(code: string, now = Date.now()) {
  prune(now);
  const drop = drops.get(code);
  if (!drop) return null;
  drop.remaining--;
  if (drop.remaining === 0) deleteRelayDrop(code);
  return { bytes: drop.bytes, remaining: drop.remaining };
}

export function resetRelayStore() {
  for (const code of drops.keys()) deleteRelayDrop(code);
}
