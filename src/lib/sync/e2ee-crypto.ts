import { syncCopy as copy } from "@/content/zh-cn";

export const E2EE_MAGIC = "HFENC1";
export const E2EE_VERSION = 1;
export const E2EE_HEADER_BYTES = 35;
const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const encoder = new TextEncoder();
const magic = encoder.encode(E2EE_MAGIC);

export function normalizeSyncSecret(input: string): string {
  const secret = input.replace(/[\s-]/g, "").toUpperCase();
  if (secret.length !== 8 || [...secret].some(c => !alphabet.includes(c))) throw new Error(copy.invalidSecret);
  return secret;
}

function formatted(input: string) {
  const secret = normalizeSyncSecret(input);
  return secret.slice(0, 4) + "-" + secret.slice(4);
}

export function generateSyncSecret(): string {
  let secret = "";
  const upper = Math.floor(256 / alphabet.length) * alphabet.length;
  while (secret.length < 8) {
    const bytes = crypto.getRandomValues(new Uint8Array(8 - secret.length));
    for (const byte of bytes) if (byte < upper) secret += alphabet[byte % alphabet.length];
  }
  return formatted(secret);
}

export function isE2eeEnvelopeBytes(bytes: Uint8Array): boolean {
  return bytes.length >= E2EE_HEADER_BYTES + 16 && magic.every((b, i) => bytes[i] === b) && bytes[6] === E2EE_VERSION;
}

async function deriveKey(secret: string, salt: Uint8Array<ArrayBuffer>) {
  if (!globalThis.crypto?.subtle) throw new Error(copy.unsupported);
  const key = await crypto.subtle.importKey("raw", encoder.encode(normalizeSyncSecret(secret)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150_000 },
    key, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptArchiveBytes(plaintext: Uint8Array, secret: string) {
  const header = new Uint8Array(E2EE_HEADER_BYTES);
  header.set(magic);
  header[6] = E2EE_VERSION;
  const salt = crypto.getRandomValues(header.subarray(7, 23));
  const iv = crypto.getRandomValues(header.subarray(23));
  const key = await deriveKey(secret, salt);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, plaintext.slice());
  const envelope = new Uint8Array(header.length + encrypted.byteLength);
  envelope.set(header);
  envelope.set(new Uint8Array(encrypted), header.length);
  return envelope;
}

export async function decryptArchiveBytes(envelope: Uint8Array, secret: string) {
  if (!isE2eeEnvelopeBytes(envelope)) throw new Error(copy.invalidEnvelope);
  const key = await deriveKey(secret, envelope.slice(7, 23));
  try {
    const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: envelope.slice(23, 35), tagLength: 128 },
      key, envelope.slice(E2EE_HEADER_BYTES));
    return new Uint8Array(bytes);
  } catch {
    throw new Error(copy.authFailed);
  }
}

export function buildSyncPairingUrl(origin: string, code: string, secret: string): string {
  if (!/^[1-9]\d{5}$/.test(code)) throw new Error(copy.invalidCode);
  const url = new URL("/settings", origin);
  url.searchParams.set("syncCode", code);
  url.hash = "k=" + formatted(secret);
  return url.href;
}

export function parseSyncPairingHash(hash: string): string | null {
  if (!hash.startsWith("#k=")) return null;
  try { return formatted(decodeURIComponent(hash.slice(3))); }
  catch { return null; }
}
