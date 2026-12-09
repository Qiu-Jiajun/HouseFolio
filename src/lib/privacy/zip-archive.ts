type ZipEntry = { name: string; data: Uint8Array };
const LOCAL = 0x04034b50, CENTRAL = 0x02014b50, END = 0x06054b50;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function checksum(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
function check(condition: unknown): asserts condition {
  if (!condition) throw new Error("Invalid or unsupported ZIP archive");
}
function safeName(name: string) {
  check(name.length && !name.startsWith("/") && !name.includes("\\") && !name.includes("..") && !/^[a-z]:/i.test(name) && !name.includes("\0"));
}
function view(data: Uint8Array) { return new DataView(data.buffer, data.byteOffset, data.byteLength); }

export function createZipArchive(entries: readonly ZipEntry[]): Uint8Array<ArrayBuffer> {
  const records = entries.map(({name, data}) => {
    safeName(name);
    return { name: encoder.encode(name), data, crc: checksum(data) };
  });
  check(records.length < 65_535 && new Set(entries.map(e => e.name)).size === entries.length);
  const localSize = records.reduce((n, r) => n + 30 + r.name.length + r.data.length, 0);
  const centralSize = records.reduce((n, r) => n + 46 + r.name.length, 0);
  check(localSize + centralSize < 0xffffffff);
  const bytes = new Uint8Array(localSize + centralSize + 22);
  const header = view(bytes);
  const u16 = (at: number, value: number) => header.setUint16(at, value, true);
  const u32 = (at: number, value: number) => header.setUint32(at, value, true);
  let offset = 0, central = localSize;
  for (const {name, data, crc} of records) {
    check(name.length <= 65535);
    u32(offset, LOCAL); u16(offset + 4, 20); u16(offset + 6, 0x0800); u16(offset + 12, 0x21);
    u32(offset + 14, crc); u32(offset + 18, data.length); u32(offset + 22, data.length); u16(offset + 26, name.length);
    bytes.set(name, offset + 30); bytes.set(data, offset + 30 + name.length);
    u32(central, CENTRAL); u16(central + 4, 20); u16(central + 6, 20); u16(central + 8, 0x0800);
    u16(central + 14, 0x21); u32(central + 16, crc); u32(central + 20, data.length); u32(central + 24, data.length);
    u16(central + 28, name.length); u32(central + 42, offset); bytes.set(name, central + 46);
    central += 46 + name.length; offset += 30 + name.length + data.length;
  }
  u32(central, END); u16(central + 8, records.length); u16(central + 10, records.length);
  u32(central + 12, centralSize); u32(central + 16, localSize);
  return bytes;
}

export function isZipBytes(bytes: Uint8Array) {
  return bytes.length >= 4 && view(bytes).getUint32(0, true) === LOCAL;
}

async function inflate(data: Uint8Array, length: number) {
  const result = new Uint8Array(length);
  const reader = new Blob([data.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      check(offset + value.length <= length);
      result.set(value, offset); offset += value.length;
    }
    check(offset === length);
    return result;
  } finally { await reader.cancel(); }
}

export async function parseZipArchive(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const header = view(bytes);
  const u16 = (at: number) => header.getUint16(at, true);
  const u32 = (at: number) => header.getUint32(at, true);
  let end = bytes.length - 22;
  const minimum = Math.max(0, end - 65535);
  while (end >= minimum && !(u32(end) === END && end + 22 + u16(end + 20) === bytes.length)) end--;
  check(end >= minimum && u16(end + 4) === 0 && u16(end + 6) === 0 && u16(end + 8) === u16(end + 10));
  const start = u32(end + 16);
  check(start + u32(end + 12) === end);
  let central = start, totalBytes = 0;
  const result = new Map<string, Uint8Array>();
  for (let i = 0; i < u16(end + 10); i++) {
    check(central + 46 <= end && u32(central) === CENTRAL);
    const flags = u16(central + 8), method = u16(central + 10);
    const packed = u32(central + 20), length = u32(central + 24), nameSize = u16(central + 28);
    const name = decoder.decode(bytes.subarray(central + 46, central + 46 + nameSize));
    safeName(name);
    check(!result.has(name) && !(flags & 1) && (method === 0 || method === 8));
    totalBytes += length;
    check(totalBytes <= 120 * 1024 * 1024);
    const local = u32(central + 42);
    check(local + 30 <= start && u32(local) === LOCAL && u16(local + 8) === method && u16(local + 6) === flags);
    const localName = u16(local + 26);
    check(decoder.decode(bytes.subarray(local + 30, local + 30 + localName)) === name);
    const dataStart = local + 30 + localName + u16(local + 28);
    check(dataStart + packed <= start);
    const packedData = bytes.subarray(dataStart, dataStart + packed);
    const data = method === 0 ? packedData : await inflate(packedData, length);
    check(data.length === length && checksum(data) === u32(central + 16));
    result.set(name, data);
    central += 46 + nameSize + u16(central + 30) + u16(central + 32);
  }
  check(central === end);
  return result;
}
