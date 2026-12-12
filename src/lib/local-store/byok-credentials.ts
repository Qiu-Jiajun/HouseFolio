import { byokCopy } from "@/content/zh-cn";
import { buildByokHeaders, normalizeByok } from "@/lib/byok/byok-headers";
import type { ByokCredentials, ByokScope } from "@/types/byok";

// Separate from the data and backup registries. Read on demand, never broadcast secrets.
export const BYOK_CREDENTIALS_STORAGE_KEY = "housefolio:byok-credentials";

export function getByokCredentials(): ByokCredentials {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(BYOK_CREDENTIALS_STORAGE_KEY);
    return raw ? normalizeByok(JSON.parse(raw)) : {};
  } catch { return {}; }
}

export function saveByokCredentials(credentials: ByokCredentials) {
  const clean = normalizeByok(credentials);
  try {
    if (!Object.keys(clean).length) window.localStorage.removeItem(BYOK_CREDENTIALS_STORAGE_KEY);
    else window.localStorage.setItem(BYOK_CREDENTIALS_STORAGE_KEY, JSON.stringify(clean));
  } catch { throw new Error(byokCopy.storageError); }
}

export function clearByokCredentials() { saveByokCredentials({}); }

export function byokHeaders(scope: ByokScope) {
  return { "Content-Type": "application/json", ...buildByokHeaders(scope, getByokCredentials()) };
}
