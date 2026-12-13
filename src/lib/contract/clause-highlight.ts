import type { ContractClauseSegment } from "./clause-segmentation";

export type HighlightRun = { text: string; highlighted: boolean };

export function splitHighlightedRuns(text: string, phrases: readonly string[]): HighlightRun[] {
  const terms = [...new Set(phrases.filter(p => p.trim()))].sort((a, b) => b.length - a.length);
  if (!terms.length) return [{ text, highlighted: false }];
  const pattern = new RegExp(terms.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const runs: HighlightRun[] = [];
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > offset) runs.push({ text: text.slice(offset, match.index), highlighted: false });
    runs.push({ text: match[0], highlighted: true });
    offset = match.index + match[0].length;
  }
  if (offset < text.length) runs.push({ text: text.slice(offset), highlighted: false });
  return runs;
}

const topics = [
  ["押金", "保证金"], ["押付", "押一", "押二", "押三", "押1", "押2", "年付", "按年预付", "预付一年"],
  ["租金", "月租"], ["水电", "水、电", "水费", "电费", "民水民电", "商水商电", "加价转供"],
  ["物业", "物管费"], ["服务费"], ["维修", "报修", "修缮"], ["转租", "转出租", "短租"],
  ["提前退租", "提前解约", "提前解除"], ["备案"], ["养宠", "宠物", "养猫", "养狗"],
  ["免租"], ["取暖", "供暖"], ["宽带", "网费"],
];

export function promiseTerms(topic: string) {
  return [topic, ...topics.filter(terms => terms.some(t => topic.includes(t))).flat()].filter(Boolean);
}

export function locatePromiseClauseIndex(clauses: readonly ContractClauseSegment[], topic: string, detail = ""): number | null {
  const terms = promiseTerms(topic);
  const fragments = detail.split(/[，。；、\s]/).filter(s => s.length >= 2);
  let best = 0, index: number | null = null;
  clauses.forEach((clause, i) => {
    const text = clause.text + "\n" + clause.title;
    const exact = detail.trim().length >= 2 && text.includes(detail);
    const hit = terms.some(t => text.includes(t));
    if (!exact && !hit) return;
    const score = (exact ? 8 : 0) + (hit ? 2 : 0) + Number(!!topic && text.includes(topic)) +
      fragments.filter(s => text.includes(s)).length;
    if (score > best) { index = i; best = score; }
  });
  return index;
}
