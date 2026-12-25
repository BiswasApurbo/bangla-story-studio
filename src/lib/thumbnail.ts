import type { ThumbnailDesign } from "./schema";
import { graphemes, visibleLength } from "./text";

export function canvasSize(format: ThumbnailDesign["format"]) {
  return format === "16:9" ? { width: 1280, height: 720 } : { width: 1080, height: 1920 };
}

export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Wraps on spaces; an over-long word breaks between letters, never inside a conjunct. */
export function wrapText(value: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const para of value.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word;
      if (measure(joined) <= maxWidth) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      if (measure(word) <= maxWidth) {
        line = word;
        continue;
      }
      for (const g of graphemes(word)) {
        if (line && measure(line + g) > maxWidth) {
          lines.push(line);
          line = g;
        } else line += g;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export interface ReadabilityCheck {
  id: string;
  label: string;
  detail: string;
  level: "good" | "warn" | "bad";
}

/** Width of the thumbnail in a phone feed, in CSS pixels. */
export const PHONE_WIDTH = { "16:9": 360, "9:16": 180 } as const;

/**
 * `drawnSize` is the headline size after fitting, on the full canvas.
 * `bg` lists the background colours the text can sit on; the worst one counts.
 */
export function readability(d: ThumbnailDesign, drawnSize: number, bg: string[]): ReadabilityCheck[] {
  const letters = visibleLength(d.headline);
  const ratio = Math.min(...bg.map((c) => contrastRatio(d.textColor, c)));
  const accent = Math.min(...bg.map((c) => contrastRatio(d.accentColor, c)));
  // A black outline separates light letters from any photo, so it lifts a failing score one step.
  const outlined = d.outline && contrastRatio(d.textColor, "#000000") >= 7;
  const phonePx = (drawnSize * PHONE_WIDTH[d.format]) / canvasSize(d.format).width;
  const checks: ReadabilityCheck[] = [
    {
      id: "length",
      label: "Headline length",
      detail: letters === 0 ? "No headline yet" : `${letters} letters (best under 25)`,
      level: letters === 0 || letters > 40 ? "bad" : letters > 25 ? "warn" : "good",
    },
    {
      id: "contrast",
      label: "Headline contrast",
      detail: `${ratio.toFixed(1)}:1 (aim for 7:1)${ratio < 7 && outlined ? ", helped by the outline" : ""}`,
      level: ratio >= 7 ? "good" : ratio >= 4.5 || outlined ? "warn" : "bad",
    },
    {
      id: "size",
      label: "Size on a phone",
      detail: `${phonePx.toFixed(0)}px in the feed (aim for 24px)`,
      level: phonePx >= 24 ? "good" : phonePx >= 16 ? "warn" : "bad",
    },
  ];
  if (d.layout !== "headline" && (d.amountA.trim() || d.amountB.trim())) {
    checks.push({
      id: "accent",
      label: "Amount contrast",
      detail: `${accent.toFixed(1)}:1 (aim for 4.5:1)`,
      level: accent >= 4.5 ? "good" : accent >= 3 ? "warn" : "bad",
    });
  }
  return checks;
}

/** Blends black over a colour, matching the dim layer drawn over a photo. */
export function dimmed(hex: string, percent: number): string {
  const k = 1 - Math.min(100, Math.max(0, percent)) / 100;
  return (
    "#" +
    [1, 3, 5]
      .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0"))
      .join("")
  );
}
