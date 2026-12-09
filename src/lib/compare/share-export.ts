import { isLongCommuteWalk } from "@/lib/algorithm/cost";
import { decisionLabels, dimensionalCopy, inspectionCopy, shareCopy as copy, zhCN } from "@/content/zh-cn";
import type { ComparisonInput } from "@/lib/algorithm/comparison";
import type { ListingTag } from "@/lib/keytag/tag-numbers";

function shareCard(model: ComparisonInput, tag?: ListingTag) {
  const missing = zhCN.common.pending;
  const money = (value?: number) => value === undefined ? missing : "¥" + value.toLocaleString("zh-CN");
  const inspection = model.inspectionSummary;
  return {
    title: [tag && "#" + tag.label, model.title].filter(Boolean).join("  "),
    area: [model.district, model.localAddressHint].filter(Boolean).join(" · ") || missing,
    facts: [
      copy.rent + "  " + money(model.rentMonthly), copy.real + "  " + money(model.effectiveMonthlyCost),
      copy.upfront + "  " + money(model.initialCashflow),
      copy.commute + "  " + (model.commuteMinutes === undefined ? missing : model.commuteMinutes + zhCN.common.minute),
      ...(model.monthlyTransitFare === undefined ? [] : [dimensionalCopy.fare(model.monthlyTransitFare)]),
      ...(model.commuteWalkingMeters === undefined ? [] : [dimensionalCopy.walkShare(model.commuteWalkingMeters) + (isLongCommuteWalk(model.commuteWalkingMeters) ? " · " + decisionLabels.longWalk : "")]),
      copy.layout + "  " + [model.areaSqm === undefined ? missing : model.areaSqm + "㎡", model.layout || missing].join(" · "),
      copy.veto + "  " + (model.vetoReasons?.join("、") || copy.none),
      copy.inspection + "  " + (inspection ? inspectionCopy.summary(inspection.checked, inspection.issueIds.length) : inspectionCopy.pending),
      copy.rating + "  " + (model.overallRating === undefined ? missing : model.overallRating + "/5"),
    ],
  };
}

export function buildComparisonShareText(models: readonly ComparisonInput[], tags: ReadonlyMap<string, ListingTag>) {
  const cards = models.map(model => {
    const {title, area, facts} = shareCard(model, tags.get(model.listingId));
    return [title, area, ...facts].join("\n");
  });
  return [copy.title, ...cards, copy.footer].join("\n\n");
}

export async function renderComparisonShareImage(models: readonly ComparisonInput[], tags: ReadonlyMap<string, ListingTag>): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(copy.imageFailed);
  const width = 420, margin = 20, padding = 16;
  const lineWidth = width - 2 * (margin + padding);
  function wrap(value: string, font: string) {
    ctx!.font = font;
    const lines: string[] = [];
    let line = "";
    for (const char of value) {
      if (char === "\n" || (line && ctx!.measureText(line + char).width > lineWidth)) {
        lines.push(line); line = "";
      }
      if (char !== "\n") line += char;
    }
    lines.push(line);
    return lines;
  }
  const titleFont = "bold 20px system-ui, sans-serif", bodyFont = "16px system-ui, sans-serif";
  const theme = getComputedStyle(document.documentElement);
  const cards = models.map(model => {
    const tag = tags.get(model.listingId);
    const card = shareCard(model, tag);
    const heading = wrap(card.title, titleFont), body = [card.area, ...card.facts].flatMap(s => wrap(s, bodyFont));
    return {heading, body, height: 36 + heading.length * 29 + body.length * 26,
      color: tag ? theme.getPropertyValue("--tag-" + tag.color).trim() || "#424d32" : "#424d32"};
  });
  const foot = wrap(copy.footer, bodyFont);
  const height = 110 + cards.reduce((h, c) => h + c.height + 14, 0) + foot.length * 25 + 32;
  canvas.width = width * 2; canvas.height = height * 2;
  ctx.scale(2,2); ctx.textBaseline = "top";
  ctx.fillStyle = "#f7f4ec"; ctx.fillRect(0,0,width,height);
  ctx.fillStyle = "#424d32"; ctx.font = "bold 28px system-ui, sans-serif"; ctx.fillText(copy.title, margin, 20);
  ctx.font = bodyFont; ctx.fillText(new Date().toLocaleDateString("zh-CN"), margin, 64);
  let y = 102;
  for (const card of cards) {
    ctx.fillStyle = "#fffcf6"; ctx.fillRect(margin,y,width - 2*margin,card.height);
    ctx.fillStyle = card.color; ctx.fillRect(margin,y,5,card.height);
    let lineY = y + padding;
    ctx.fillStyle = "#424d32"; ctx.font = titleFont;
    for (const line of card.heading) { ctx.fillText(line,margin+padding,lineY); lineY += 29; }
    lineY += 4; ctx.font = bodyFont; ctx.fillStyle = "#33362e";
    for (const line of card.body) { ctx.fillText(line,margin+padding,lineY); lineY += 26; }
    y += card.height + 14;
  }
  ctx.fillStyle="#53574d"; ctx.font=bodyFont;
  for (const line of foot) {ctx.fillText(line, margin, y); y += 25;}
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error(copy.imageFailed)), "image/png"));
}

export function downloadShareBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url; link.download = fileName; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
