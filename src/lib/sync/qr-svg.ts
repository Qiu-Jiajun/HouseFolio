import { syncCopy } from "@/content/zh-cn";

// QR Model 2, ECC M. Entries are data codewords, parity words per block, block count.
const levels = [
  [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2],
  [86, 24, 2], [108, 16, 4], [124, 18, 4], [154, 22, 4],
];

function multiply(a: number, b: number) {
  let value = 0;
  while (b) {
    if (b & 1) value ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
    b >>>= 1;
  }
  return value;
}

function parity(block: number[], length: number) {
  let generator = [1];
  let root = 1;
  for (let degree = 0; degree < length; degree++) {
    const next = [...generator, 0];
    generator.forEach((coefficient, i) => { next[i + 1] ^= multiply(coefficient, root); });
    generator = next;
    root = multiply(root, 2);
  }
  const work = block.concat(Array(length).fill(0));
  for (let i = 0; i < block.length; i++) {
    const factor = work[i];
    for (let j = 0; j < generator.length; j++) work[i + j] ^= multiply(factor, generator[j]);
  }
  return work.slice(block.length);
}

function interleave(bytes: Uint8Array, version: number) {
  const [capacity, ecc, count] = levels[version - 1];
  // Four byte-mode bits, eight length bits and a four-bit terminator.
  const words = [0x40 | (bytes.length >> 4)];
  let carry = (bytes.length & 15) << 4;
  for (const byte of bytes) {
    words.push(carry | (byte >> 4));
    carry = (byte & 15) << 4;
  }
  words.push(carry);
  for (let i = 0; words.length < capacity; i++) words.push(i % 2 ? 0x11 : 0xec);
  const blocks: number[][] = [];
  for (let i = 0; i < count; i++) {
    const length = Math.floor(capacity / count) + Number(i >= count - capacity % count);
    blocks.push(words.splice(0, length));
  }
  const result: number[] = [];
  for (const group of [blocks, blocks.map(block => parity(block, ecc))]) {
    for (let i = 0; i < group[count - 1].length; i++) {
      for (const block of group) if (i < block.length) result.push(block[i]);
    }
  }
  return result;
}

function bch(value: number, length: number, divisor: number) {
  let remainder = value << length;
  for (let bit = 17; bit >= length; bit--) {
    if ((remainder >>> bit) & 1) remainder ^= divisor << (bit - length);
  }
  return (value << length) | remainder;
}

function drawFormat(grid: number[][], mask: number) {
  const size = grid.length;
  const format = bch(mask, 10, 0x537) ^ 0x5412; // ECC M has format prefix 00.
  for (let i = 0; i < 15; i++) {
    const bit = (format >> i) & 1;
    if (i < 8) grid[i < 6 ? i : i + 1][8] = bit;
    else grid[8][i === 8 ? 7 : 14 - i] = bit;
    if (i < 8) grid[8][size - 1 - i] = bit;
    else grid[size - 15 + i][8] = bit;
  }
  grid[size - 8][8] = 1;
}

function functionPatterns(version: number) {
  const size = 17 + version * 4;
  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(-1));
  for (let i = 0; i < size; i++) grid[i][6] = grid[6][i] = 1 - i % 2;
  function square(cx: number, cy: number, radius: number) {
    for (let y = Math.max(0, cy - radius); y <= Math.min(size - 1, cy + radius); y++) {
      for (let x = Math.max(0, cx - radius); x <= Math.min(size - 1, cx + radius); x++) {
        const ring = Math.max(Math.abs(x - cx), Math.abs(y - cy));
        grid[y][x] = Number(radius === 4 ? ring !== 2 && ring !== 4 : ring !== 1);
      }
    }
  }
  square(3, 3, 4); square(size - 4, 3, 4); square(3, size - 4, 4);
  if (version > 1) {
    const last = size - 7;
    const centers = version < 7 ? [6, last] : [6, (6 + last) / 2, last];
    for (const x of centers) for (const y of centers) {
      if ((x === 6 && (y === 6 || y === last)) || (y === 6 && x === last)) continue;
      square(x, y, 2);
    }
  }
  if (version >= 7) {
    const value = bch(version, 12, 0x1f25);
    for (let i = 0; i < 18; i++) {
      const x = size - 11 + i % 3, y = Math.floor(i / 3);
      grid[y][x] = grid[x][y] = (value >> i) & 1;
    }
  }
  drawFormat(grid, 0);
  return grid;
}

const masks: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  x => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => x * y % 2 + x * y % 3 === 0,
  (x, y) => (x * y % 2 + x * y % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0,
];

function penalty(grid: number[][]) {
  const size = grid.length;
  let score = 0, dark = 0;
  for (let i = 0; i < size; i++) {
    for (const line of [grid[i], grid.map(row => row[i])]) {
      const text = line.join("");
      for (const run of text.match(/1{5,}|0{5,}/g) ?? []) score += run.length - 2;
      score += 40 * (text.match(/(?=10111010000|00001011101)/g)?.length ?? 0);
    }
    for (let j = 0; j < size; j++) {
      const cell = grid[i][j];
      dark += cell;
      if (i && j && grid[i - 1][j] === cell && grid[i][j - 1] === cell && grid[i - 1][j - 1] === cell) score += 3;
    }
  }
  return score + 10 * Math.floor(Math.abs(20 * dark / (size * size) - 10));
}

export function encodeQrMatrix(text: string) {
  const bytes = new TextEncoder().encode(text);
  const version = levels.findIndex(([capacity]) => bytes.length + 2 <= capacity) + 1;
  if (!version) throw new Error(syncCopy.tooLong);
  const words = interleave(bytes, version);
  const base = functionPatterns(version);
  const size = base.length;
  let best = base, min = Infinity;
  for (const [index, mask] of masks.entries()) {
    const grid = base.map(row => row.slice());
    drawFormat(grid, index);
    let bit = 0, up = true;
    for (let right = size - 1; right > 0; right -= 2) {
      if (right === 6) right--;
      for (let i = 0; i < size; i++) {
        const y = up ? size - 1 - i : i;
        for (let x = right; x >= right - 1; x--) {
          if (grid[y][x] !== -1) continue;
          const value = ((words[bit >> 3] ?? 0) >> (7 - bit % 8)) & 1;
          grid[y][x] = value ^ Number(mask(x, y));
          bit++;
        }
      }
      up = !up;
    }
    const score = penalty(grid);
    if (score < min) { best = grid; min = score; }
  }
  return { version, size, modules: best.map(row => row.map(Boolean)) };
}

export function renderQrSvg(text: string, quietZone = 4) {
  const { size, modules } = encodeQrMatrix(text);
  const gap = Number.isInteger(quietZone) && quietZone >= 0 ? quietZone : 4;
  const side = size + 2 * gap;
  const path: string[] = [];
  modules.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) path.push(`M${x + gap} ${y + gap}h1v1h-1z`);
  }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" role="img" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/><path fill="#1e2418" d="${path.join("")}"/></svg>`;
}
