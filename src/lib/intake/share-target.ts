export type ShareTargetParams = { title?: string; text?: string; url?: string };
export const MAX_SHARED_TEXT_CHARS = 4000;

export function sanitizeSharedHttpUrl(raw?: string) {
  if (!raw) return undefined;
  try {
    const url = new URL(raw.trim());
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    return undefined;
  }
}

function limit(text: string, size: number) {
  return text.slice(0, size).replace(/[\uD800-\uDBFF]$/, "");
}

export function composeSharedListingText(params: ShareTargetParams) {
  const parts = [params.title, params.text].map(part => part?.trim()).filter(Boolean);
  const url = sanitizeSharedHttpUrl(params.url);
  if (url && !parts.some(part => part?.includes(url) || part?.split(/\s+/).some(word => sanitizeSharedHttpUrl(word) === url))) parts.push(url);
  return limit(parts.join("\n").replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n"), MAX_SHARED_TEXT_CHARS);
}

export function buildNewListingShareHref(sharedText: string) {
  return "/portfolio/new?" + new URLSearchParams({ sharedText: limit(sharedText, 1600) });
}
