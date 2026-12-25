import type { ThumbnailDesign } from "./schema";
import { canvasSize, wrapText } from "./thumbnail";

const FONTS: Record<ThumbnailDesign["font"], { family: string; weight: number }> = {
  baloo: { family: '"Baloo Da 2 Variable"', weight: 800 },
  hind: { family: '"Hind Siliguri"', weight: 700 },
  noto: { family: '"Noto Sans Bengali Variable"', weight: 800 },
  tiro: { family: '"Tiro Bangla"', weight: 400 },
};
export const FONT_LABEL: Record<ThumbnailDesign["font"], string> = {
  baloo: "Baloo Da 2 (rounded, loud)",
  hind: "Hind Siliguri (clean)",
  noto: "Noto Sans Bengali (heavy)",
  tiro: "Tiro Bangla (storybook)",
};

/** Bangla has marks above and below the letters, so lines need extra room. */
const LEADING = 1.32;

function cssFont(d: Pick<ThumbnailDesign, "font">, size: number): string {
  const f = FONTS[d.font];
  return `${f.weight} ${size}px ${f.family}, "Hind Siliguri", sans-serif`;
}

/** Canvas silently falls back to a system font unless the web font is already loaded. */
export async function loadThumbnailFont(d: ThumbnailDesign): Promise<void> {
  const sample = `${d.headline}${d.amountA}${d.amountB}${d.amountALabel}${d.amountBLabel}বাংলা Aa1`;
  await Promise.all([
    document.fonts.load(cssFont(d, 100), sample),
    document.fonts.load('700 100px "Hind Siliguri"', sample),
  ]);
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function fit(ctx: CanvasRenderingContext2D, d: ThumbnailDesign, text: string, box: Box, wanted: number) {
  let size = wanted;
  for (;;) {
    ctx.font = cssFont(d, size);
    const lines = wrapText(text, box.w, (s) => ctx.measureText(s).width);
    if (size <= 28 || lines.length * size * LEADING <= box.h) return { size, lines };
    size -= 4;
  }
}

function fitLine(ctx: CanvasRenderingContext2D, d: ThumbnailDesign, text: string, maxWidth: number, wanted: number): number {
  let size = wanted;
  ctx.font = cssFont(d, size);
  while (size > 24 && ctx.measureText(text).width > maxWidth) {
    size -= 4;
    ctx.font = cssFont(d, size);
  }
  return size;
}

function paint(ctx: CanvasRenderingContext2D, d: ThumbnailDesign, text: string, x: number, y: number, size: number, color: string) {
  ctx.font = cssFont(d, size);
  if (d.outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(6, size * 0.14);
    ctx.strokeStyle = "#000000";
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function amount(ctx: CanvasRenderingContext2D, d: ThumbnailDesign, box: Box, value: string, label: string, color: string, big: number) {
  const cx = box.x + box.w / 2;
  const hasLabel = label.trim() !== "";
  const labelSize = hasLabel ? fitLine(ctx, d, label, box.w, Math.round(big * 0.42)) : 0;
  const size = fitLine(ctx, d, value, box.w, big);
  const total = size * LEADING + labelSize * LEADING;
  let y = box.y + (box.h - total) / 2;
  if (hasLabel) {
    paint(ctx, d, label, cx, y + (labelSize * LEADING) / 2, labelSize, d.textColor);
    y += labelSize * LEADING;
  }
  paint(ctx, d, value, cx, y + (size * LEADING) / 2, size, color);
}

export interface DrawResult {
  /** Headline size after shrinking to fit, on the full canvas. */
  size: number;
  /** Colours found behind the headline, before any text is drawn. */
  behind: string[];
}

export function drawThumbnail(canvas: HTMLCanvasElement, d: ThumbnailDesign, image: HTMLImageElement | null): DrawResult {
  const { width, height } = canvasSize(d.format);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { size: d.headlineSize, behind: [d.bgFrom, d.bgTo] };

  if (image) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    ctx.fillStyle = `rgb(0 0 0 / ${d.imageDim / 100})`;
    ctx.fillRect(0, 0, width, height);
  } else {
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, d.bgFrom);
    g.addColorStop(1, d.bgTo);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  const wide = d.format === "16:9";
  const pad = wide ? 56 : 72;
  // Vertical video keeps clear of the app's own buttons at the top and bottom.
  const top = wide ? 40 : 260;
  const bottom = wide ? height - 40 : height - 420;
  const a = d.amountA.trim() ? d.amountA : "";
  const b = d.amountB.trim() ? d.amountB : "";
  const amounts = d.layout === "headline" ? 0 : Number(a !== "") + Number(b !== "");

  let head: Box = { x: pad, y: top, w: width - pad * 2, h: bottom - top };
  const slots: Box[] = [];
  if (amounts > 0 && d.layout === "stack" && wide) {
    const right = 470;
    head = { ...head, w: width - pad * 3 - right };
    const h = (bottom - top) / amounts;
    for (let i = 0; i < amounts; i++) slots.push({ x: width - pad - right, y: top + i * h, w: right, h });
  } else if (amounts > 0 && wide) {
    const h = 260;
    head = { ...head, h: head.h - h };
    const w = (width - pad * (amounts + 1)) / amounts;
    for (let i = 0; i < amounts; i++) slots.push({ x: pad + i * (w + pad), y: bottom - h, w, h });
  } else if (amounts > 0) {
    const side = d.layout === "split" && amounts === 2;
    const h = side ? 380 : 300;
    const block = side ? h : h * amounts;
    head = { ...head, h: head.h - block };
    for (let i = 0; i < amounts; i++) {
      slots.push(
        side
          ? { x: pad + i * ((width - pad) / 2), y: bottom - block, w: (width - pad * 3) / 2, h }
          : { x: pad, y: bottom - block + i * h, w: width - pad * 2, h },
      );
    }
  }

  const behind = image ? sample(ctx, head) : [d.bgFrom, d.bgTo];

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const { size, lines } = fit(ctx, d, d.headline, head, d.headlineSize);
  const step = size * LEADING;
  let y = head.y + (head.h - lines.length * step) / 2 + step / 2;
  for (const line of lines) {
    paint(ctx, d, line, head.x + head.w / 2, y, size, d.textColor);
    y += step;
  }

  const big = wide ? 128 : 150;
  let slot = 0;
  if (slots.length && a) amount(ctx, d, slots[slot++], a, d.amountALabel, d.textColor, Math.round(big * 0.8));
  if (slots.length && b) amount(ctx, d, slots[slot], b, d.amountBLabel, d.accentColor, big);
  return { size, behind };
}

/** Average colours of a 6 by 3 grid behind the headline. */
function sample(ctx: CanvasRenderingContext2D, box: Box): string[] {
  const out: string[] = [];
  const w = Math.floor(box.w / 6);
  const h = Math.floor(box.h / 3);
  if (w < 1 || h < 1) return ["#000000"];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      const px = ctx.getImageData(Math.floor(box.x + c * w), Math.floor(box.y + r * h), w, h).data;
      const sum = [0, 0, 0];
      let n = 0;
      for (let i = 0; i < px.length; i += 4 * 37) {
        sum[0] += px[i];
        sum[1] += px[i + 1];
        sum[2] += px[i + 2];
        n++;
      }
      out.push("#" + sum.map((s) => Math.round(s / n).toString(16).padStart(2, "0")).join(""));
    }
  }
  return out;
}

/** Shrinks a photo so several designs fit in browser storage. */
export async function imageToDataUrl(file: File, maxSide = 1280): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.78);
}
