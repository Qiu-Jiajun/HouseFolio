import { bundleCopy as copy } from "@/content/zh-cn";

export const MAX_BUNDLE_BYTES = 150 * 1024 * 1024;

function check(ok: unknown, message: string = copy.zip): asserts ok {
  if (!ok) throw new Error(message);
}

export function bundlePath(name: string) {
  const path = name.replaceAll("\\", "/").replace(/^(\.\/)+/, "");
  check(path && !/^\/|^[a-z]:/i.test(path) && !path.includes("\0") &&
    !path.split("/").some(part => part === ".." || part === "."), copy.path);
  return path;
}

export function normalizeBundleFiles<T>(entries: Iterable<[string, T]>) {
  const files = new Map<string, T>();
  for (const [name, data] of entries) {
    const path = bundlePath(name);
    if (path.endsWith("/") || /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/i.test(path)) continue;
    check(!files.has(path), copy.path);
    files.set(path, data);
  }
  const names = [...files.keys()];
  const prefix = names[0]?.split("/")[0] + "/";
  if (!names.length || !names.every(name => name.startsWith(prefix))) return files;
  return new Map([...files].map(([name, data]) => [name.slice(prefix.length), data]));
}

function decodeName(bytes: Uint8Array, flags: number) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch {
    check(!(flags & 0x800), copy.encoding);
    try { return new TextDecoder("gb18030", { fatal: true }).decode(bytes); }
    catch { throw new Error(copy.encoding); }
  }
}

async function expand(input: Uint8Array, size: number) {
  const stream = new Blob([input.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const output = new Uint8Array(size);
  let at = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      check(at + value.length <= size, copy.size);
      output.set(value, at);
      at += value.length;
    }
    check(at === size);
    return output;
  } catch { throw new Error(copy.zip); }
  finally { await reader.cancel(); }
}

// Use the central directory for sizes, including archives with trailing data descriptors.
export async function readOpenZip(bytes: Uint8Array) {
  check(bytes.length <= MAX_BUNDLE_BYTES, copy.size);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset: number) => view.getUint16(offset, true);
  const u32 = (offset: number) => view.getUint32(offset, true);
  let end = bytes.length - 22;
  const floor = Math.max(0, end - 65535);
  while (end >= floor && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
  check(end >= floor && !u16(end + 4) && !u16(end + 6) && u16(end + 8) === u16(end + 10));
  const start = u32(end + 16);
  check(start + u32(end + 12) === end);
  const entries: [string, Uint8Array<ArrayBuffer>][] = [];
  let cursor = start, total = 0;
  for (let i = 0; i < u16(end + 10); i++) {
    check(cursor + 46 <= end && u32(cursor) === 0x02014b50);
    const flags = u16(cursor + 8), method = u16(cursor + 10);
    const packed = u32(cursor + 20), size = u32(cursor + 24), nameLength = u16(cursor + 28);
    total += size;
    check(total <= MAX_BUNDLE_BYTES, copy.size);
    check(!(flags & 1) && (method === 0 || method === 8));
    const offset = u32(cursor + 42);
    check(offset + 30 <= start && u32(offset) === 0x04034b50 &&
      u16(offset + 6) === flags && u16(offset + 8) === method && u16(offset + 26) === nameLength);
    const name = decodeName(bytes.subarray(cursor + 46, cursor + 46 + nameLength), flags);
    check(decodeName(bytes.subarray(offset + 30, offset + 30 + nameLength), flags) === name);
    const path = bundlePath(name);
    const dataStart = offset + 30 + nameLength + u16(offset + 28);
    check(dataStart + packed <= start);
    cursor += 46 + nameLength + u16(cursor + 30) + u16(cursor + 32);
    if (path.endsWith("/") || /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/i.test(path)) continue;
    const data = bytes.subarray(dataStart, dataStart + packed);
    check(method === 8 || packed === size);
    entries.push([path, method === 8 ? await expand(data, size) : data.slice()]);
  }
  check(cursor === end);
  return normalizeBundleFiles(entries);
}
