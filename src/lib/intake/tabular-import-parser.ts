import { bundleCopy } from "@/content/zh-cn";
import type { BundleListing, ImportTable } from "@/types/import-bundle";

type Column = keyof BundleListing;
const aliases: [Column, RegExp][] = [
  ["externalId", /来源编号|房源编号|^编号$/], ["sourceUrl", /链接|网址|原帖|url/i],
  ["sourcePlatform", /来源|渠道|平台/], ["addressHint", /小区|地址|位置|楼盘|社区/],
  ["title", /标题|房源|名称|房名/], ["commuteMinutes", /通勤|时长|耗时/],
  ["layout", /户型|房型/], ["area", /面积|平米/], ["district", /区域|商圈|片区/],
  ["serviceFeeMonthly", /服务费/], ["propertyFeeMonthly", /物业/], ["agencyFeeMonths", /中介费.*月/],
  ["utilityType", /水电/], ["paymentCycle", /押付|支付方式/], ["heatingFeeAnnual", /年.*暖|暖.*年/],
  ["rentalType", /整租|合租|出租方式/], ["rent", /租金|月租|价格|报价/], ["floorInfo", /楼层/],
  ["hasElevator", /电梯/], ["orientation", /朝向/], ["photos", /图片|照片/],
  ["contactPhoneOrWechat", /联系方|电话/], ["contactName", /联系人/], ["surroundingNotes", /周边|配套/],
  ["notes", /备注|说明|笔记/],
];

function infer(header: string): Column | "" {
  const exact = Object.entries(bundleCopy.columns).find(([key, name]) => key === header || name === header);
  return (exact?.[0] as Column | undefined) ?? aliases.find(([, pattern]) => pattern.test(header))?.[0] ?? "";
}

function csv(text: string) {
  const rows: string[][] = [];
  const delimiter = text.split("\n")[0].includes("\t") ? "\t" : ",";
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (c === delimiter || c === "\n")) {
      row.push(cell.trim()); cell = "";
      if (c === "\n") { if (row.some(Boolean)) rows.push(row); row = []; }
    } else cell += c;
  }
  if (quoted) throw new Error(bundleCopy.invalid);
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function markdownCells(line: string) {
  return line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(cell =>
    cell.trim().replace(/\\\|/g, "|").replace(/\*\*|\x60/g, ""));
}

export function parseImportTables(input: string): ImportTable[] {
  const text = input.trim().replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  const tables: ImportTable[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].includes("|") || !markdownCells(lines[i]).every(cell => /^:?-{2,}:?$/.test(cell))) continue;
    const headers = markdownCells(lines[i - 1]);
    const rows: string[][] = [];
    while (lines[i + 1]?.includes("|")) {
      if (lines[i + 2]?.includes("|") && markdownCells(lines[i + 2]).every(c => /^:?-{2,}:?$/.test(c))) break;
      rows.push(markdownCells(lines[++i]));
    }
    if (rows.length) tables.push({ headers, rows, mapping: headers.map(infer) });
  }
  if (tables.length) return tables;
  const [headers, ...rows] = csv(text);
  if (!headers || headers.length < 2 || !rows.length) throw new Error(bundleCopy.invalid);
  return [{ headers, rows, mapping: headers.map(infer) }];
}

export function mapTableRows(tables: ImportTable[]) {
  return tables.flatMap(({ rows, mapping }) => rows.map(cells => {
    const record: Record<string, string> = {};
    cells.forEach((cell, i) => {
      const key = mapping[i];
      if (!key || !cell) return;
      const link = cell.match(/\[([^\]]*)\]\((https?:\/\/[^)]+)\)/i);
      const value = cell.replace(/\[([^\]]*)\]\([^)]+\)/g, "$1").trim();
      if (link && (key === "title" || key === "addressHint")) record.sourceUrl ??= link[2];
      record[key] = key === "sourceUrl" && link ? link[2] : value;
    });
    return record;
  }));
}

export function numericCell(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string") return;
  const n = value.normalize("NFKC").replace(/[,，]/g, "").match(/-?\d+(?:\.\d+)?/);
  return n ? Number(n[0]) : undefined;
}

export function durationCell(value: unknown) {
  if (typeof value !== "string") return numericCell(value);
  const time = value.match(/(\d+)\s*(?:小时|时|h)\s*(\d+)?/i);
  return time ? Number(time[1]) * 60 + Number(time[2] || 0) : numericCell(value);
}
