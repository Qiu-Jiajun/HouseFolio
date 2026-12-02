/**
 * A20: Smiley Sans is only allowed on digits, brand and CONTROLLED vocabulary.
 * Layout is free user input, so the cover word is rebuilt from a closed set
 * (一居…五居, 开间, LOFT) or null (caller then uses the system font).
 * Matches the G2 specimen (`specimen-v3/data.js` layoutWord).
 */
const CN_DIGIT: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5 };
const WORD = ["", "一居", "两居", "三居", "四居", "五居"] as const;

export type LayoutWord = { text: string } | null;

export function layoutWord(layout: string | undefined | null): LayoutWord {
  const raw = (layout ?? "").trim();
  if (!raw) return null;
  if (/开间|单间/.test(raw)) return { text: "开间" };
  if (/loft/i.test(raw)) return { text: "LOFT" };
  const m = /([1-5一二两三四五])\s*[室房居]/.exec(raw);
  if (!m) return null;
  const rooms = CN_DIGIT[m[1]] ?? Number(m[1]);
  return rooms >= 1 && rooms <= 5 ? { text: WORD[rooms] } : null;
}
