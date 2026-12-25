"use client";

import { Button, Icon, IconButton, TextField, copyText } from "@/components/ui";

/** Accepts "#1f4e79", "1F4E79" or "#abc". Null when it is not a colour. */
export function readHex(value: string): string | null {
  const v = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(v)) return `#${v}`;
  if (/^[0-9a-f]{3}$/.test(v)) return `#${[...v].map((c) => c + c).join("")}`;
  return null;
}

export function PaletteView({ colors }: { colors: string[] }) {
  if (colors.length === 0) return null;
  return (
    <ul aria-label="Colour palette" className="flex flex-wrap gap-1.5">
      {colors.map((c, i) => (
        <li key={`${c}-${i}`}>
          <button
            type="button"
            onClick={() => copyText(c, `${c} copied`)}
            aria-label={`Copy colour ${c}`}
            title="Copy"
            className="flex min-h-9 items-center gap-2 rounded-lg border border-line pr-2.5 pl-1.5 text-sm text-muted tabular-nums transition-colors hover:border-control hover:text-text"
          >
            <span className="size-6 rounded-md border border-control/60" style={{ background: c }} />
            {c}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function PaletteEditor({
  colors, onColors, draft, onDraft, error,
}: {
  colors: string[];
  onColors: (colors: string[]) => void;
  /** Colour typed or picked but not added yet. */
  draft: string;
  onDraft: (v: string) => void;
  error: string | null;
}) {
  const hex = readHex(draft);
  const repeat = hex !== null && colors.includes(hex);
  const add = () => {
    if (!hex || repeat) return;
    onColors([...colors, hex]);
    onDraft("");
  };
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium text-muted">Colour palette</legend>
      {colors.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {colors.map((c, i) => (
            <li key={`${c}-${i}`} className="flex items-center gap-1 rounded-lg border border-line pl-2 text-sm tabular-nums">
              <span className="size-6 rounded-md border border-control/60" style={{ background: c }} />
              <span className="px-1">{c}</span>
              <IconButton label={`Copy ${c}`} onClick={() => copyText(c, `${c} copied`)}>
                <Icon name="copy" className="size-4" />
              </IconButton>
              <IconButton label={`Remove ${c}`} onClick={() => onColors(colors.filter((_, j) => j !== i))}>
                <Icon name="close" className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-start gap-2">
        <input
          type="color"
          aria-label="Pick a colour"
          value={hex ?? "#808080"}
          onChange={(e) => onDraft(e.target.value)}
          className="mt-6 h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-control/70 bg-ink p-1"
        />
        <TextField
          className="flex-1"
          label="Hex code"
          placeholder="#1f4e79"
          spellCheck={false}
          autoComplete="off"
          value={draft}
          onValue={onDraft}
          error={error ?? (repeat ? "This colour is already in the palette." : null)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || draft === "") return;
            e.preventDefault();
            add();
          }}
        />
        <Button className="mt-6" onClick={add} disabled={!hex || repeat}>
          Add
        </Button>
      </div>
    </fieldset>
  );
}
