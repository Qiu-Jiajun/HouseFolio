import type { CSSProperties } from "react";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import { keytagCopy } from "@/content/zh-cn";

export function KeyTag({ tag, small = false }: { tag: ListingTag; small?: boolean }) {
  return <span aria-label={keytagCopy.number(tag.label)} className={`kt-tag ${small ? "kt-tag-small" : ""} ${tag.label.length > 2 ? "kt-tag-wide" : ""}`}
    style={{ "--tag-color": `var(--tag-${tag.color})` } as CSSProperties}>{tag.label}</span>;
}
