import { contractUpgradeCopy as copy } from "@/content/zh-cn";

export type ChecklistCandidate = { id: string; text: string; category: string; source: "rule" | "missing" | "ai" | "manual" };
const evidence = {
  deposit_deadline: /^(?=.*(?:押金|保证金))(?=.*(?:退还|返还|退回|退清))(?=.*(?:当日|当天|当场|[一二三四五六七八九十\d]+个?(?:工作)?[天日]内))/,
  handover_list: /(?:交割|交接|家具|家电|物品|设施设备)(?:物品|明细)?(?:单|清单|表)/,
  historical_bills: /(?:交割前|交付前|入住前|历史|原房东)[^。；\n]{0,32}(?:欠费|欠款|费用)[^。；\n]{0,20}(?:结清|付清|承担)|(?:结清|付清)[^。；\n]{0,20}(?:欠费|欠款)/,
  utility_rates: /(?:水电|水、电|水费|电费|燃气)[^。；\n]{0,35}(?:单价|按表|元[\/／]|每度|每吨|民用标准|居民标准|账单|市政标准)/,
  repair_deadline: /(?:报修|维修)[^。；\n]{0,35}(?:小时|工作日|日内|天内|当天|当日)/,
  sublease_terms: /转租|转出租/,
};

export const MISSING_CLAUSE_IDS = Object.keys(evidence) as (keyof typeof evidence)[];

export function findMissingClauses(text: string): ChecklistCandidate[] {
  const sentences = text.split(/[。；;\n]/);
  return MISSING_CLAUSE_IDS.filter(id =>
    !sentences.some(sentence => evidence[id].test(sentence) &&
      !/(?:未约定|未提及|未写明|未附|未提供|不提供|缺少|缺失|待定)/.test(sentence)),
  ).map(id => ({ id, text: copy.missing[id], category: "missing", source: "missing" }));
}

export const ownershipChecks: ChecklistCandidate[] = Object.entries(copy.verification)
  .map(([id, text]) => ({ id: "verify-" + id, text, category: "verification", source: "manual" }));

export function checklistMarkdown(items: readonly ChecklistCandidate[]) {
  return "# " + copy.title + "\n\n" + items.map(item => "- [ ] " + item.text).join("\n");
}
