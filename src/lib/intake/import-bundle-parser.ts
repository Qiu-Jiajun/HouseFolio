import { bundleCopy as copy } from "@/content/zh-cn";
import type { ImportBundleV1, ImportTable } from "@/types/import-bundle";
import { parseImportBundle as parseData } from "./import-bundle-data";
import { MAX_BUNDLE_BYTES, normalizeBundleFiles, readOpenZip } from "./open-zip-reader";
import { mapTableRows, parseImportTables } from "./tabular-import-parser";

export function parseImportBundle(value: unknown): ImportBundleV1 {
  return parseData(value, new Date().toISOString());
}

export function parseImportText(input: string): { bundle?: ImportBundleV1; tables: ImportTable[] } {
  const text = input.trim().replace(/^\x60{3}(?:json|markdown|csv)?\s*([\s\S]*?)\x60{3}$/i, "$1").trim();
  if (text.startsWith("[") || text.startsWith("{")) {
    let raw;
    try { raw = JSON.parse(text); } catch { throw new Error(copy.invalid); }
    return { bundle: parseImportBundle(raw), tables: [] };
  }
  const tables = parseImportTables(text);
  return { tables, bundle: tables.every(t => t.mapping.includes("title") || t.mapping.includes("addressHint"))
    ? parseImportBundle(mapTableRows(tables)) : undefined };
}

export async function readImportFiles(input: File[]) {
  if (!input.length || input.reduce((sum, file) => sum + file.size, 0) > MAX_BUNDLE_BYTES) {
    throw new Error(copy.size);
  }
  let files: Map<string, File>;
  if (input.length === 1 && /\.zip$/i.test(input[0].name)) {
    const archive = await readOpenZip(new Uint8Array(await input[0].arrayBuffer()));
    files = new Map();
    for (const [path, bytes] of archive) {
      const type = /\.jpe?g$/i.test(path) ? "image/jpeg" : /\.png$/i.test(path) ? "image/png" :
        /\.webp$/i.test(path) ? "image/webp" : "";
      files.set(path, new File([bytes], path.split("/").pop()!, { type }));
    }
  } else {
    files = normalizeBundleFiles(input.map(file => [file.webkitRelativePath || file.name, file]));
  }
  const main = files.get("listings.json") ?? (files.size === 1 ? [...files.values()][0] : undefined);
  if (!main) throw new Error(copy.missing);
  return { ...parseImportText(await main.text()), files };
}

// Directory drops expose entries in pages. Drain each reader before moving on.
export async function droppedBundleFiles(transfer: DataTransfer) {
  const roots = Array.from(transfer.items, item => item.webkitGetAsEntry?.()).filter(
    (entry): entry is FileSystemEntry => Boolean(entry));
  if (!roots.some(entry => entry.isDirectory)) return Array.from(transfer.files);
  const files: File[] = [];
  async function visit(entry: FileSystemEntry) {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      Object.defineProperty(file, "webkitRelativePath", { value: entry.fullPath.slice(1) });
      files.push(file);
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch.length) break;
      for (const child of batch) await visit(child);
    }
  }
  for (const root of roots) await visit(root);
  return files;
}
