export type RestoreDiffSummary = {
  currentListingCount: number;
  incomingListingCount: number;
  localOnlyCount: number;
  incomingOnlyCount: number;
  overlapCount: number;
  currentPhotoCount: number;
  incomingPhotoCount: number;
  isFullArchive: boolean;
  coveredGroupCount: number;
  omittedGroupCount: number;
  hasListingsInPayload: boolean;
};

// The parser has already removed unknown groups. Keep the v1 count in sync with its allowlist.
const groupCount = 15;

export function computeRestoreDiff({ currentListingIds, currentPhotoCount, incomingPayload, incomingPhotoCount, isFullArchive }: {
  currentListingIds: readonly string[];
  currentPhotoCount: number;
  incomingPayload: Record<string, unknown>;
  incomingPhotoCount: number;
  isFullArchive: boolean;
}): RestoreDiffSummary {
  const current = new Set(currentListingIds);
  const incoming = new Set<string>();
  const rows = incomingPayload["housefolio:listings"];
  if (Array.isArray(rows)) {
    for (const row of rows) if (typeof row?.id === "string" && row.id.trim()) incoming.add(row.id);
  }
  const overlapCount = [...incoming].filter(id => current.has(id)).length;
  const coveredGroupCount = Object.keys(incomingPayload).length;
  return {
    currentListingCount: current.size, incomingListingCount: incoming.size,
    localOnlyCount: current.size - overlapCount, incomingOnlyCount: incoming.size - overlapCount, overlapCount,
    currentPhotoCount, incomingPhotoCount, isFullArchive, coveredGroupCount,
    omittedGroupCount: groupCount - coveredGroupCount, hasListingsInPayload: Array.isArray(rows),
  };
}
