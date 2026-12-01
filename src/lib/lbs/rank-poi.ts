import type { ResolvedPoiCandidate, ResolvePoiInput } from "@/types/listing-intake";

const phase = /[一二三四五六七八九十\d]+期/g;
export function rankPoiCandidates(input: ResolvePoiInput, items: ResolvedPoiCandidate[]) {
  const query = input.query.trim();
  const district = input.districtHint?.replace(/区$/, "");
  const ranked = items.map(item => {
    const exact = item.name === query;
    const sameDistrict = Boolean(district && item.district.includes(district));
    const districtMismatch = Boolean(district && item.district && !sameDistrict);
    const related = item.name.includes(query) || query.includes(item.name);
    const matchConfidence = exact && !districtMismatch ? "high" : related ? "medium" : "low";
    const score = (exact ? 4 : related ? 2 : 0) + (sameDistrict ? 3 : districtMismatch ? -3 : 0);
    return { candidate: { ...item, matchConfidence } as ResolvedPoiCandidate, score };
  }).sort((a,b) => b.score - a.score);
  const first = ranked[0];
  const ambiguous = first && ranked.slice(1).some(({candidate, score}) =>
    score === first.score || (!query.match(phase) && candidate.name.replace(phase, "") === first.candidate.name.replace(phase, "") &&
      (!district || candidate.district.includes(district))));
  const candidates = ranked.map(({candidate}) => candidate);
  if (ambiguous) for (const item of candidates) if (item.matchConfidence === "high") item.matchConfidence = "medium";
  return { candidates: candidates.slice(0, input.maxResults ?? 8), recommendedIndex: candidates[0]?.matchConfidence === "high" ? 0 : null };
}
