import { contractUpgradeCopy as copy } from "@/content/zh-cn";

const maxFileBytes = 5 * 1024 * 1024;
const maxXmlBytes = 24 * 1024 * 1024;
type Inflater = (data: Uint8Array<ArrayBuffer>) => Promise<Uint8Array<ArrayBuffer>>;

const inflate: Inflater = async data => {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxXmlBytes) {
      await reader.cancel();
      throw new Error(copy.tooLarge);
    }
    chunks.push(value.slice());
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
};

function xmlText(paragraph: string) {
  const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return [...paragraph.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(match =>
    match[1].replace(/&(amp|lt|gt|quot|apos|#x[\da-f]+|#\d+);/gi, (original, entity: string) => {
      const lower = entity.toLowerCase();
      if (entities[lower]) return entities[lower];
      const point = lower.startsWith("#x") ? parseInt(lower.slice(2), 16) : Number(lower.slice(1));
      if (point === 9 || point === 10 || point === 13 ||
          (point >= 0x20 && point <= 0xd7ff) || (point >= 0xe000 && point <= 0xfffd) ||
          (point >= 0x10000 && point <= 0x10ffff)) return String.fromCodePoint(point);
      return original;
    }),
  ).join("");
}

export async function extractDocxText(buffer: ArrayBuffer, expand: Inflater = inflate) {
  const data = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const utf8 = new TextDecoder();
  let end = buffer.byteLength - 22;
  while (end >= Math.max(0, buffer.byteLength - 65557) && data.getUint32(end, true) !== 0x06054b50) end--;
  if (end < Math.max(0, buffer.byteLength - 65557)) throw new Error(copy.empty);
  const count = data.getUint16(end + 10, true);
  let entry = data.getUint32(end + 16, true);
  for (let i = 0; i < count && entry + 46 <= buffer.byteLength; i++) {
    if (data.getUint32(entry, true) !== 0x02014b50) break;
    const nameLength = data.getUint16(entry + 28, true);
    const name = utf8.decode(bytes.subarray(entry + 46, entry + 46 + nameLength));
    if (name === "word/document.xml") {
      if (data.getUint32(entry + 24, true) > maxXmlBytes) throw new Error(copy.tooLarge);
      const header = data.getUint32(entry + 42, true);
      const offset = header + 30 + data.getUint16(header + 26, true) + data.getUint16(header + 28, true);
      const packed = bytes.subarray(offset, offset + data.getUint32(entry + 20, true));
      const method = data.getUint16(entry + 10, true);
      if (method !== 0 && method !== 8) throw new Error(copy.empty);
      const xml = utf8.decode(method === 0 ? packed : await expand(packed));
      return [...xml.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)].map(p => xmlText(p[1])).filter(Boolean).join("\n");
    }
    entry += 46 + nameLength + data.getUint16(entry + 30, true) + data.getUint16(entry + 32, true);
  }
  throw new Error(copy.empty);
}

export function checkPdfText(text: string) {
  if ((text.match(/[\p{L}\p{N}]/gu) ?? []).length < 8) throw new Error(copy.scanned);
  return text.trim();
}

async function extractPdfText(buffer: ArrayBuffer) {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = getDocument({ data: new Uint8Array(buffer), useWorkerFetch: false, disableFontFace: true });
  try {
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join(""));
      page.cleanup();
    }
    return checkPdfText(pages.join("\n"));
  } finally {
    await task.destroy();
  }
}

export async function extractContractDocument(file: File) {
  if (file.size > maxFileBytes) throw new Error(copy.tooLarge);
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!["txt", "md", "pdf", "docx"].includes(extension ?? "")) throw new Error(copy.format);
  try {
    const text = extension === "docx" ? await extractDocxText(await file.arrayBuffer())
      : extension === "pdf" ? await extractPdfText(await file.arrayBuffer()) : await file.text();
    if (!text.trim()) throw new Error(copy.empty);
    return text;
  } catch (error) {
    if (error instanceof Error && (error.message === copy.tooLarge || error.message === copy.scanned)) throw error;
    throw new Error(copy.empty);
  }
}
