import type { PrecheckAnnotation } from "./listing-research";

export type AiReviewItem = {
  listingId?: string;
  tagNo?: string | number;
  title: string;
  detail?: string;
  severity?: PrecheckAnnotation["severity"];
  kind?: PrecheckAnnotation["kind"];
  suggestedQuestion?: string;
  references?: string[];
  modelLabel?: string;
};

export type AiReviewPatchV1 = {
  format: "housefolio-ai-review-patch";
  patchVersion: 1;
  assistantLabel?: string;
  generatedAt?: string;
  items: AiReviewItem[];
};

export type ReviewPreviewItem = {
  index: number;
  tag?: string;
  title: string;
} & (
  | { status: "ready"; listingId: string; annotation: PrecheckAnnotation }
  | { status: "unmatched" | "invalid" | "duplicate" | "full" }
);
