"use client";

import { useEffect, useRef, useState } from "react";
import type { ThumbnailDesign } from "@/lib/schema";
import { useData } from "@/lib/store";
import { formatTaka, parseAmount, slugify } from "@/lib/text";
import { canvasSize, readability } from "@/lib/thumbnail";
import { FONT_LABEL, drawThumbnail, imageToDataUrl, loadThumbnailFont, type DrawResult } from "@/lib/thumbnail-draw";
import { toast } from "@/lib/toast";
import {
  Bn, Button, Checkbox, Field, Icon, Segmented, SelectField, TextArea, TextField, cx, downloadFile, inputClass,
} from "../ui";

const LAYOUTS = [
  { value: "split", label: "Amounts below" },
  { value: "stack", label: "Amounts beside" },
  { value: "headline", label: "Headline only" },
] as const;

export function Editor({
  design: d, onChange, onDuplicate, onDelete,
}: {
  design: ThumbnailDesign;
  onChange: (patch: Partial<ThumbnailDesign>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const data = useData();
  const main = useRef<HTMLCanvasElement>(null);
  const phone = useRef<HTMLCanvasElement>(null);
  const small = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [drawn, setDrawn] = useState<DrawResult | null>(null);
  const image = useImage(d.image);
  const { width, height } = canvasSize(d.format);
  const wide = d.format === "16:9";

  useEffect(() => {
    let live = true;
    const draw = () => {
      if (!live || !main.current) return;
      const result = drawThumbnail(main.current, d, image);
      for (const target of [phone.current, small.current]) {
        if (!target) continue;
        target.width = width / 2;
        target.height = height / 2;
        const ctx = target.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(main.current, 0, 0, target.width, target.height);
        }
      }
      setDrawn(result);
    };
    loadThumbnailFont(d).then(draw, draw);
    return () => {
      live = false;
    };
  }, [d, image, width, height]);

  const checks = readability(d, drawn?.size ?? d.headlineSize, drawn?.behind ?? [d.bgFrom, d.bgTo]);
  const shrunk = drawn !== null && drawn.size < d.headlineSize;
  const story = data.stories.find((s) => s.id === d.storyId);

  const exportPng = async () => {
    await loadThumbnailFont(d);
    if (!main.current) return;
    drawThumbnail(main.current, d, image);
    main.current.toBlob((blob) => {
      if (!blob) return toast("The PNG could not be made.", { tone: "error" });
      downloadFile(`${slugify(d.name || d.headline, "thumbnail")}-${width}x${height}.png`, blob);
      toast(`PNG saved, ${width} × ${height}`);
    }, "image/png");
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    try {
      onChange({ image: await imageToDataUrl(f) });
    } catch {
      toast("That file could not be opened as an image.", { tone: "error" });
    }
  };

  const amount = (key: "amountA" | "amountB", label: string, hint: string) => {
    const n = parseAmount(d[key]);
    const tidy = formatTaka(d[key]);
    return (
      <div>
        <TextField label={label} placeholder={hint} value={d[key]} onValue={(v) => onChange({ [key]: v })} />
        {n !== null && tidy !== d[key] && (
          <Button small variant="ghost" className="mt-1" onClick={() => onChange({ [key]: tidy })}>
            Write as <Bn>{tidy}</Bn>
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6 lg:sticky lg:top-6 lg:self-start">
        <canvas
          ref={main}
          width={width}
          height={height}
          role="img"
          aria-label={`Preview: ${d.headline || "no headline"}`}
          className={cx("h-auto rounded-xl border border-line", wide ? "w-full" : "mx-auto max-h-[70dvh] w-auto max-w-full")}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={exportPng}>
            <Icon name="download" /> Export PNG
          </Button>
          <Button onClick={onDuplicate}>
            <Icon name="copy" /> Duplicate
          </Button>
          <Button variant="ghost" onClick={onDelete}>
            <Icon name="trash" /> Delete
          </Button>
        </div>

        <section aria-labelledby="read-h">
          <h2 id="read-h" className="mb-2 text-lg">Readability check</h2>
          <ul className="divide-y divide-line">
            {checks.map((c) => (
              <li key={c.id} className="flex items-start gap-3 py-2">
                <Icon
                  name={c.level === "good" ? "check" : c.level === "warn" ? "warn" : "close"}
                  className={cx("mt-0.5 size-5", { good: "text-good", warn: "text-warn", bad: "text-bad" }[c.level])}
                />
                <span className="min-w-0">
                  <span className="font-medium">{c.label}</span>
                  <span className="sr-only">: {{ good: "good", warn: "could be better", bad: "needs work" }[c.level]}</span>
                  <span className="block text-sm text-muted">{c.detail}</span>
                </span>
              </li>
            ))}
          </ul>
          {shrunk && (
            <p className="mt-2 text-sm text-warn">
              The headline was shrunk from {d.headlineSize} to {drawn.size} to fit. Fewer words would let it grow.
            </p>
          )}
        </section>

        <section aria-labelledby="phone-h">
          <h2 id="phone-h" className="text-lg">At phone size</h2>
          <p className="mb-3 text-sm text-muted">
            {wide ? "In the home feed, and as a small suggested video." : "As a Shorts shelf cover, and in a small grid."} The time badge covers the lower right corner.
          </p>
          <div className="flex flex-wrap items-start gap-5">
            <figure className={cx("max-w-full", wide ? "w-[360px]" : "w-[180px]")}>
              <div className="relative">
                <canvas ref={phone} aria-hidden="true" className="h-auto w-full rounded-lg" />
                {wide && <TimeBadge />}
              </div>
              <figcaption className="mt-2 text-sm">
                <Bn className="font-medium">{story?.title || d.name || d.headline || "Video title"}</Bn>
                <span className="block text-muted">{data.channels.find((c) => c.id === story?.channelId)?.name ?? "Your channel"}</span>
              </figcaption>
            </figure>
            <figure className={wide ? "w-[140px]" : "w-[90px]"}>
              <div className="relative">
                <canvas ref={small} aria-hidden="true" className="h-auto w-full rounded" />
                {wide && <TimeBadge />}
              </div>
              <figcaption className="mt-2 text-sm text-muted">Small</figcaption>
            </figure>
          </div>
        </section>
      </div>

      <div className="min-w-0 space-y-5">
        <TextArea
          label="Headline · শিরোনাম"
          hint="Press Enter to choose where the line breaks."
          rows={2}
          inputClassName="font-display text-xl"
          value={d.headline}
          onValue={(headline) => onChange({ headline })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {amount("amountA", "First amount", "৳৪০")}
          <TextField label="First label" placeholder="তখন" value={d.amountALabel} onValue={(amountALabel) => onChange({ amountALabel })} />
          {amount("amountB", "Contrast amount", "৮ লাখ")}
          <TextField label="Contrast label" placeholder="আজ" value={d.amountBLabel} onValue={(amountBLabel) => onChange({ amountBLabel })} />
        </div>
        {d.layout === "headline" && (d.amountA || d.amountB) && (
          <p className="text-sm text-warn">The amounts are hidden because the layout is headline only.</p>
        )}
        <div className="space-y-3">
          <Segmented
            label="Format"
            value={d.format}
            onValue={(format) => onChange({ format })}
            options={[
              { value: "16:9", label: "16:9 video" },
              { value: "9:16", label: "9:16 Short" },
            ]}
          />
          <br />
          <Segmented label="Layout" value={d.layout} onValue={(layout) => onChange({ layout })} options={LAYOUTS} />
        </div>
        <SelectField
          label="Font"
          value={d.font}
          onValue={(font) => onChange({ font })}
          options={(Object.keys(FONT_LABEL) as ThumbnailDesign["font"][]).map((f) => ({ value: f, label: FONT_LABEL[f] }))}
        />
        <Field label={`Headline size: ${d.headlineSize}`}>
          {(a) => (
            <input
              {...a}
              type="range"
              min={48}
              max={260}
              step={4}
              value={d.headlineSize}
              onChange={(e) => onChange({ headlineSize: Number(e.target.value) })}
              className="h-9 w-full accent-accent"
            />
          )}
        </Field>
        <Checkbox label="Black outline around the letters" checked={d.outline} onValue={(outline) => onChange({ outline })} />
        <div className="grid grid-cols-2 gap-4">
          <ColorField label="Text" value={d.textColor} onValue={(textColor) => onChange({ textColor })} />
          <ColorField label="Contrast amount" value={d.accentColor} onValue={(accentColor) => onChange({ accentColor })} />
          {!d.image && (
            <>
              <ColorField label="Background from" value={d.bgFrom} onValue={(bgFrom) => onChange({ bgFrom })} />
              <ColorField label="Background to" value={d.bgTo} onValue={(bgTo) => onChange({ bgTo })} />
            </>
          )}
        </div>
        <div className="space-y-3 border-t border-line pt-5">
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Background image file"
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => file.current?.click()}>
              <Icon name="upload" /> {d.image ? "Change image" : "Add background image"}
            </Button>
            {d.image && <Button variant="ghost" onClick={() => onChange({ image: null })}>Remove image</Button>}
          </div>
          <p className="text-sm text-muted">Use only artwork you made or have the right to use. It is shrunk and stays in this browser.</p>
          {d.image && (
            <Field label={`Darken image: ${d.imageDim}%`}>
              {(a) => (
                <input {...a} type="range" min={0} max={90} step={5} value={d.imageDim} onChange={(e) => onChange({ imageDim: Number(e.target.value) })} className="h-9 w-full accent-accent" />
              )}
            </Field>
          )}
        </div>
        <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <TextField label="Design name" value={d.name} onValue={(name) => onChange({ name })} />
          <SelectField
            label="Story"
            value={d.storyId ?? ""}
            onValue={(v) => onChange({ storyId: v || null })}
            options={[{ value: "", label: "No story" }, ...data.stories.map((s) => ({ value: s.id, label: s.title || "Untitled" }))]}
          />
        </div>
      </div>
    </div>
  );
}

function TimeBadge() {
  return (
    <span aria-hidden="true" className="absolute right-1.5 bottom-1.5 rounded bg-black/85 px-1 text-xs font-medium text-white">
      14:32
    </span>
  );
}

/** A picker plus a text box, because a colour picker alone is hard to use by keyboard. */
function ColorField({ label, value, onValue }: { label: string; value: string; onValue: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const bad = draft !== null && !/^#[0-9a-f]{6}$/i.test(draft);
  return (
    <Field label={label} error={bad ? "Use a code like #ffc53d." : null}>
      {(a) => (
        <div className="flex gap-2">
          <input
            type="color"
            aria-label={`${label} picker`}
            value={value}
            onChange={(e) => {
              setDraft(null);
              onValue(e.target.value);
            }}
            className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-control/70 bg-ink p-1"
          />
          <input
            {...a}
            value={draft ?? value}
            spellCheck={false}
            onChange={(e) => {
              setDraft(e.target.value);
              if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onValue(e.target.value.toLowerCase());
            }}
            onBlur={() => setDraft(null)}
            className={cx(inputClass, "min-w-0")}
          />
        </div>
      )}
    </Field>
  );
}

function useImage(src: string | null): HTMLImageElement | null {
  const [loaded, setLoaded] = useState<{ src: string; img: HTMLImageElement } | null>(null);
  useEffect(() => {
    if (!src) return;
    let live = true;
    const img = new Image();
    img.onload = () => live && setLoaded({ src, img });
    img.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  return src !== null && loaded?.src === src ? loaded.img : null;
}
