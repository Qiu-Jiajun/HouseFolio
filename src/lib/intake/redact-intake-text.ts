import type { PiiType } from "@/types/listing-intake";

const webLink = /https?:\/\/[^\s<>"【】（）()，。；！？、]+/gi;
export function extractWebUrls(text: string) {
  return Array.from(text.matchAll(webLink)).flatMap(([match]) => {
    try { return [new URL(match.replace(/[.,;!?)\]}]+$/, ""))]; }
    catch { return []; }
  });
}

const rules: [PiiType, RegExp][] = [
  ["email", /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi],
  ["identity", /(?<!\d)\d{17}[\dXx](?!\d)/g],
  ["contact", /(?:微信|vx|wx|V信|加V|QQ)[号：:\s]*[A-Za-z0-9_-]{4,32}/gi],
  ["phone", /(?<!\d)(?:\+?86[\s-]*)?1[3-9](?:[\s-]*\d){9}(?!\d)/g],
  ["door", /(?:\d+\s*(?:号楼|栋|幢|座)\s*)?(?:\d+\s*单元\s*)?\d{2,5}\s*(?:室|户|房)(?!型)|\d+\s*(?:号楼|栋|幢|座)\s*(?:\d+\s*单元\s*)?\d{3,4}|\d+\s*单元\s*\d{3,4}|\d+\s*(?:号楼|栋|幢|单元)/g],
];
export function redactIntakeText(raw: string) {
  const redactedPiiTypes: PiiType[] = [];
  let redactedText = raw.replace(webLink, (value) => {
    try { const url = new URL(value); return url.origin + url.pathname; }
    catch { return ""; }
  });
  for (const [type, pattern] of rules) {
    redactedText = redactedText.replace(pattern, () => {
      if (!redactedPiiTypes.includes(type)) redactedPiiTypes.push(type);
      return "〔已隐去〕";
    });
  }
  return { redactedText, redactedPiiTypes };
}
