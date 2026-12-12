import { byokCopy } from "@/content/zh-cn";
import { BYOK_PRESETS, type ByokCredentials, type ByokScope, type ModelCredentials } from "@/types/byok";

export class InvalidByok extends Error {
  constructor() { super(byokCopy.invalid); }
}

function clean(value: unknown, limit: number) {
  if (typeof value !== "string" || !value.trim() || value.length > limit || /[^\x20-\x7e]|,/.test(value)) {
    throw new InvalidByok();
  }
  return value.trim();
}

// URL parsing canonicalizes shortened, hexadecimal and integer IPv4 literals.
export function isPublicAddress(address: string) {
  if (address.includes(":")) {
    const ip = address.toLowerCase().replace(/^\[|\]$/g, "");
    // Only global unicast addresses. Exclude documentation and transition prefixes.
    return /^[23][0-9a-f]{3}:/.test(ip) && !/^200[12]:(?:0:|:|db8:)/.test(ip) && !ip.startsWith("2002:");
  }
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || !parts.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) return false;
  const [a, b, c] = parts;
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
}

export function normalizeByokBaseUrl(input: string) {
  const raw = clean(input, 1024);
  if (!/^https?:\/\/[^/]/i.test(raw) || /[\\?#@\s]/.test(raw) || !URL.canParse(raw)) throw new InvalidByok();
  const url = new URL(raw);
  const host = url.hostname;
  const local = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i.test(raw);
  const literal = host.startsWith("[") || /^[\d.]+$/.test(host);
  const publicHost = literal ? isPublicAddress(host) : host.includes(".") &&
    !/(?:^|\.)(?:local|localhost|internal|localdomain|lan|home|arpa|intranet|corp|onion)$/.test(host) &&
    host.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label));
  if (url.username || url.password || (!local && (url.protocol !== "https:" || !publicHost))) throw new InvalidByok();
  return url.href.replace(/\/+$/, "");
}

function modelConfig({ baseUrl, apiKey, model }: ModelCredentials): ModelCredentials {
  const normalized = normalizeByokBaseUrl(baseUrl);
  return { baseUrl: normalized, apiKey: !apiKey && normalized.startsWith("http:") ? "ollama" : clean(apiKey, 512),
    model: clean(model, 160) };
}

export function normalizeByok(value: ByokCredentials): ByokCredentials {
  const result: ByokCredentials = {};
  if (value.textModel) {
    const { preset } = value.textModel;
    if (preset !== undefined && !Object.hasOwn(BYOK_PRESETS, preset)) throw new InvalidByok();
    result.textModel = { ...modelConfig(value.textModel), preset };
  }
  if (value.visionModel) result.visionModel = modelConfig(value.visionModel);
  if (value.amapWebKey) result.amapWebKey = clean(value.amapWebKey, 256);
  return result;
}

const prefix = "x-housefolio-byok-";
const amapHeader = prefix + "amap-key";
function names(scope: "text" | "vision") {
  const start = scope === "text" ? prefix : prefix + "vision-";
  return [start + "base-url", start + "api-key", start + "model"];
}

export function buildByokHeaders(scope: ByokScope, credentials: ByokCredentials): Record<string, string> {
  const config = normalizeByok(credentials);
  if (scope === "amap") return config.amapWebKey ? { [amapHeader]: config.amapWebKey } : {};
  const value = scope === "text" ? config.textModel : config.visionModel;
  if (!value) return {};
  const [base, secret, model] = names(scope);
  return { [base]: value.baseUrl, [secret]: value.apiKey, [model]: value.model };
}

export function readByokFromRequest(request: Request, scope: "amap"): string | undefined;
export function readByokFromRequest(request: Request, scope: "text" | "vision"): ModelCredentials | undefined;
export function readByokFromRequest(request: Request, scope: ByokScope) {
  const { headers } = request;
  if (scope === "amap") return headers.has(amapHeader) ? clean(headers.get(amapHeader), 256) : undefined;
  const keys = names(scope);
  if (!keys.some(key => headers.has(key))) return;
  const [baseUrl, apiKey, model] = keys.map(key => headers.get(key) ?? "");
  return modelConfig({ baseUrl, apiKey, model });
}
