/**
 * Bangla-aware text helpers. None of these ever modify stored text; anything
 * that rewrites characters (compareKey, toLatinDigits) is for comparison only.
 */

const HASANTA = "\u09CD";
const JOINERS = /[\u200B-\u200D\u2060\uFEFF]/g;
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

let segmenter: Intl.Segmenter | null | undefined;
function getSegmenter(): Intl.Segmenter | null {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl !== "undefined" && "Segmenter" in Intl
        ? new Intl.Segmenter("bn", { granularity: "grapheme" })
        : null;
  }
  return segmenter;
}

/**
 * Splits text into what a reader sees as single letters. A conjunct such as
 * "ক্ষ" is one unit; engines that still split after a hasanta are corrected.
 */
export function graphemes(value: string): string[] {
  const seg = getSegmenter();
  const raw = seg
    ? Array.from(seg.segment(value), (s) => s.segment)
    : (value.match(/\P{M}[\p{M}\u200C\u200D]*|[\p{M}\u200C\u200D]+/gu) ?? []);
  const out: string[] = [];
  for (const g of raw) {
    const prev = out[out.length - 1];
    const joins =
      prev !== undefined &&
      /^[\u0985-\u09B9\u09CE\u09DC-\u09DF\u09F0\u09F1]/.test(g) &&
      (prev.endsWith(HASANTA) || prev.endsWith(HASANTA + "\u200D"));
    if (joins) out[out.length - 1] = prev + g;
    else out.push(g);
  }
  return out;
}

/** Visible characters, ignoring spaces. */
export function visibleLength(value: string): number {
  return graphemes(value).filter((g) => g.trim() !== "" && !/^[\u200B-\u200D]+$/.test(g)).length;
}

/** Words that carry a letter or digit; a lone "।" or "-" is not a word. */
export function countWords(value: string): number {
  return value.split(/\s+/u).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/**
 * Splits into sentences without losing a character: joining the result always
 * returns the input. Closing quotes stay with their sentence, and a dot inside
 * a number ("৪.৫০") does not end one.
 */
export function splitSentences(value: string): string[] {
  const out: string[] = [];
  const re = /[।॥?!…]+["'”’»)\]]*\s*|\.(?!\p{N})["'”’»)\]]*(?:\s+|$)|\n+\s*/gu;
  let start = 0;
  for (const m of value.matchAll(re)) {
    const end = m.index + m[0].length;
    if (value.slice(start, end).trim() === "" && out.length > 0) {
      out[out.length - 1] += value.slice(start, end);
    } else {
      out.push(value.slice(start, end));
    }
    start = end;
  }
  if (start < value.length) out.push(value.slice(start));
  return out;
}

export function countSentences(value: string): number {
  return splitSentences(value).filter((s) => /[\p{L}\p{N}]/u.test(s)).length;
}

export function toLatinDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export function hasDigit(value: string): boolean {
  return /\p{Nd}/u.test(value);
}

/** Canonical form for matching only: same letters compare equal however encoded. */
export function compareKey(value: string): string {
  return toLatinDigits(value.normalize("NFC"))
    .replace(JOINERS, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

/** 0-1 likeness of two titles, by shared letter pairs (Dice coefficient). */
export function similarity(a: string, b: string): number {
  const ka = compareKey(a);
  const kb = compareKey(b);
  if (ka === "" || kb === "") return 0;
  if (ka === kb) return 1;
  const pairs = (s: string) => {
    const g = graphemes(s);
    const map = new Map<string, number>();
    for (let i = 0; i < g.length - 1; i++) {
      const p = g[i] + g[i + 1];
      map.set(p, (map.get(p) ?? 0) + 1);
    }
    return map;
  };
  const pa = pairs(ka);
  const pb = pairs(kb);
  let total = 0;
  let shared = 0;
  for (const n of pa.values()) total += n;
  for (const [p, n] of pb) {
    total += n;
    shared += Math.min(n, pa.get(p) ?? 0);
  }
  return total === 0 ? 0 : (2 * shared) / total;
}

/** Indian/Bangladeshi digit grouping: 1250000 -> 12,50,000 */
export function groupLakh(value: number): string {
  const sign = value < 0 ? "-" : "";
  const s = String(Math.abs(Math.trunc(value)));
  if (s.length <= 3) return sign + s;
  const head = s.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ",");
  return `${sign}${head},${s.slice(-3)}`;
}

/** Reads "৫,০০,০০০ টাকা", "5 লাখ", "১.৫ কোটি". Returns null when no number is present. */
export function parseAmount(value: string): number | null {
  const s = toLatinDigits(value.normalize("NFC")).replace(/(\d),(?=\d)/g, "$1");
  const m = s.match(/(\d+(?:\.\d+)?)\s*(হাজার|লাখ|লক্ষ|কোটি|k\b|lakh|lac|crore)?/iu);
  if (!m) return null;
  const unit = (m[2] ?? "").toLowerCase();
  const scale =
    unit === "হাজার" || unit === "k"
      ? 1e3
      : ["লাখ", "লক্ষ", "lakh", "lac"].includes(unit)
        ? 1e5
        : unit === "কোটি" || unit === "crore"
          ? 1e7
          : 1;
  return Math.round(Number(m[1]) * scale);
}

/** "৳৫,০০,০০০" for thumbnails; returns the input untouched when it has no number. */
export function formatTaka(value: string): string {
  const n = parseAmount(value);
  return n === null ? value : `৳${toBanglaDigits(groupLakh(n))}`;
}

/** Trims to n visible letters without cutting a conjunct in half. */
export function clip(value: string, max: number): string {
  const g = graphemes(value);
  return g.length <= max ? value : g.slice(0, max).join("").trimEnd() + "…";
}

export function slugify(value: string, fallback: string): string {
  const s = value
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
  return clip(s, 60).replace(/…$/, "") || fallback;
}
