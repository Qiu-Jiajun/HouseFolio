import { aiBriefCopy, zhCN } from "@/content/zh-cn";
import { redactContractClauseExcerpt } from "@/lib/contract/ai-safe-input";
import { redactIntakeText } from "@/lib/intake/redact-intake-text";

export type RedactCategory = "local" | "link" | "contact" | "phone" | "email" | "identity" | "bank" | "door" | "contract" | "source";
const escapeLiteral = (s: string) => s.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&");
const normalize = (s: string) => s.normalize("NFKC").replace(/[\u200b-\u200d\ufeff]/g, "");
const sources = Object.entries(zhCN.addListingForm.sourcePlatformOptions)
  .filter(([key]) => /^\w+$/.test(key) && !key.includes("_") && key !== "manual" && key !== "other")
  .flatMap(([key, label]) => [escapeLiteral(label).replace(" ", "\\s*"), ...(key === "58" ? [] : ["\\b" + key + "\\b"])]);
const sourcePattern = new RegExp([...sources, "微[信博]", "抖[音]", "朋友圈", "QQ", "爬[取虫]", "抓[取房]", "反[爬]"].join("|"), "gi");

export function redactForExternalAi(input: string, dynamicSecrets: readonly string[] = []) {
  let text = normalize(input);
  const categories = new Set<RedactCategory>();
  let hitCount = 0;
  function mask(category: RedactCategory, pattern: RegExp) {
    text = text.replace(pattern, () => {
      categories.add(category);
      hitCount++;
      return aiBriefCopy.hidden;
    });
  }

  const secrets = [...new Set(dynamicSecrets.map(s => normalize(s.trim())).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (secrets.length) mask("local", new RegExp(secrets.map(escapeLiteral).join("|"), "gi"));
  // URLs can carry credentials or a contact in their path as well as the query.
  mask("link", /(?:https?:\/\/|www\.|data:image\/)[^\s<>"，。；！？、,;!]+/gi);
  mask("contract", /(?:合同原文|合同正文|室友资料|室友信息)\s*[:：][^\n]*/g);
  mask("email", /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi);
  mask("contact", /(?:微\s*信|vx|wx(?:id)?|v信|加v|qq|联系方式)[号为是:=\s]*[a-z0-9_.@-]{1,}/gi);
  mask("identity", /(?<!\d)\d(?:[\s-]*\d){16}[\s-]*[\dx](?!\d)/gi);
  mask("phone", /(?<!\d)(?:\+?86[\s-]*)?1[\s-]*[3-9](?:[\s-]*\d){9}(?!\d)/g);
  mask("bank", /(?<!\d)\d(?:[\s-]*\d){11,18}(?!\d)/g);
  mask("door", /(?:[a-z\d一二三四五六七八九十百零〇]+\s*(?:号楼|#楼?|栋|幢|座|单元|号院|号(?!线|门))\s*[- ]*)+(?:[a-z]?\d{1,5}(?:室|户|房间?|号)?)?|\d{1,3}-\d{1,2}-\d{2,5}|[a-z]\d{2,5}室|\d{2,5}\s*(?:室|户|房间?|号门)(?!型)|(?:门牌号?|房间号|室号|房号)\s*:?\s*[a-z\d-]+/gi);

  const contract = redactContractClauseExcerpt(text);
  if (contract !== text.replace(/\s+/g, " ").trim()) {
    categories.add("contract");
    hitCount += Math.max(1, contract.match(/\[[^\]]+已脱敏\]/g)?.length ?? 0);
  }
  const intake = redactIntakeText(contract);
  for (const type of intake.redactedPiiTypes) categories.add(type);
  hitCount += (intake.redactedText.match(/〔已隐去〕/g)?.length ?? 0) - (contract.match(/〔已隐去〕/g)?.length ?? 0);
  text = intake.redactedText;
  mask("source", sourcePattern);
  return { text, hitCount, categories: [...categories] };
}
