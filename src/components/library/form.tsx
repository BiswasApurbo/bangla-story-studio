"use client";

import { useState } from "react";
import { Button, Checkbox, TextArea, TextField } from "@/components/ui";
import type { Character, Location, SymbolicObject } from "@/lib/schema";
import { PaletteEditor, readHex } from "./palette";
import type { LibraryKind } from "./usage";

/** One editable shape for all three kinds; `fromDraft` keeps only what a kind stores. */
export type Draft = Omit<Character, "createdAt"> &
  Omit<Location, "createdAt"> &
  Omit<SymbolicObject, "createdAt"> & { createdAt: string };

export type LibraryItem = Character | Location | SymbolicObject;

type Key = "role" | "age" | "designNotes" | "voiceNotes" | "description" | "mood" | "meaning";
const FIELDS: Record<LibraryKind, { key: Key; label: string; hint?: string; long?: boolean }[]> = {
  characters: [
    { key: "role", label: "Role · ভূমিকা" },
    { key: "age", label: "Age · বয়স", hint: "A range works too, for a story that spans years." },
    { key: "designNotes", label: "Design notes", hint: "What must look the same in every shot.", long: true },
    { key: "voiceNotes", label: "Voice notes", long: true },
  ],
  locations: [
    { key: "description", label: "Description · বর্ণনা", long: true },
    { key: "mood", label: "Mood · আবহ", hint: "Time of day, light, weather." },
  ],
  symbols: [
    { key: "meaning", label: "Meaning · অর্থ", hint: "What the object stands for in the story.", long: true },
    { key: "designNotes", label: "Design notes", hint: "What must look the same in every shot.", long: true },
  ],
};

export function toDraft(item: { id: string; createdAt: string } & Partial<Draft>): Draft {
  return {
    name: "", role: "", age: "", designNotes: "", voiceNotes: "", description: "", mood: "", meaning: "",
    palette: [], doNotReuse: false, doNotReuseReason: "", demo: false, ...item,
  };
}

export function fromDraft(kind: LibraryKind, d: Draft): LibraryItem {
  const { id, name, doNotReuse, doNotReuseReason, demo, createdAt } = d;
  const base = { id, name, doNotReuse, doNotReuseReason, demo, createdAt };
  if (kind === "characters") {
    return { ...base, role: d.role, age: d.age, designNotes: d.designNotes, voiceNotes: d.voiceNotes, palette: d.palette };
  }
  if (kind === "locations") return { ...base, description: d.description, mood: d.mood, palette: d.palette };
  return { ...base, meaning: d.meaning, designNotes: d.designNotes };
}

export function LibraryForm({
  kind, initial, noun, onSave, onCancel,
}: {
  kind: LibraryKind;
  initial: Draft;
  noun: string;
  onSave: (d: Draft) => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState(initial);
  const [hex, setHex] = useState("");
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const nameless = d.name.trim() === "";
  const badHex = hex.trim() !== "" && readHex(hex) === null;
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (nameless || badHex) return;
        // A colour still in the box was meant to be kept.
        const extra = readHex(hex);
        onSave(extra && !d.palette.includes(extra) ? { ...d, palette: [...d.palette, extra] } : d);
      }}
    >
      <TextField
        className="sm:col-span-2"
        label="Name · নাম"
        value={d.name}
        onValue={(name) => set({ name })}
        error={tried && nameless ? `Give the ${noun} a name.` : null}
        autoFocus
        required
      />
      {FIELDS[kind].map((f) =>
        f.long ? (
          <TextArea key={f.key} className="sm:col-span-2" rows={2} label={f.label} hint={f.hint} value={d[f.key]} onValue={(v) => set({ [f.key]: v })} />
        ) : (
          <TextField key={f.key} className={kind === "characters" ? undefined : "sm:col-span-2"} label={f.label} hint={f.hint} value={d[f.key]} onValue={(v) => set({ [f.key]: v })} />
        ),
      )}
      {kind !== "symbols" && (
        <div className="sm:col-span-2">
          <PaletteEditor
            colors={d.palette}
            onColors={(palette) => set({ palette })}
            draft={hex}
            onDraft={setHex}
            error={tried && badHex ? "Use six hex digits, for example #1f4e79, or clear the box." : null}
          />
        </div>
      )}
      <div className="sm:col-span-2">
        <Checkbox
          label="Do not reuse"
          hint="Warns you when this appears in more than one story."
          checked={d.doNotReuse}
          onValue={(doNotReuse) => set({ doNotReuse })}
        />
        {d.doNotReuse && (
          <TextField className="mt-2" label="Reason" value={d.doNotReuseReason} onValue={(doNotReuseReason) => set({ doNotReuseReason })} />
        )}
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary">Save {noun}</Button>
      </div>
    </form>
  );
}
