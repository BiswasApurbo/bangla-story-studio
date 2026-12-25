"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Button, ConfirmDialog, Dialog, EmptyState, Icon, PageHeader, Segmented, TextField,
} from "@/components/ui";
import { addItem, deleteCharacter, deleteLocation, deleteSymbol, patchItem } from "@/lib/actions";
import { newId } from "@/lib/ids";
import type { AppData } from "@/lib/schema";
import { update, updateWithUndo, useData } from "@/lib/store";
import { compareKey } from "@/lib/text";
import { toast } from "@/lib/toast";
import { LibraryCard } from "./card";
import { LibraryForm, fromDraft, toDraft, type Draft } from "./form";
import { useHashTarget } from "./hash";
import { LIBRARY_KINDS, plural, usageOf, type LibraryKind, type Usage } from "./usage";

const KIND: Record<
  LibraryKind,
  { noun: string; tab: string; prefix: string; empty: string; remove: (d: AppData, id: string) => AppData }
> = {
  characters: {
    noun: "character", tab: "Characters · চরিত্র", prefix: "char", remove: deleteCharacter,
    empty: "Add the people of your stories once, then pick them in every shot list.",
  },
  locations: {
    noun: "location", tab: "Locations · জায়গা", prefix: "loc", remove: deleteLocation,
    empty: "Add the places you draw, with their mood and colours, so they stay the same in every scene.",
  },
  symbols: {
    noun: "object", tab: "Symbolic objects · প্রতীক", prefix: "sym", remove: deleteSymbol,
    empty: "Add the object your story turns on. This page then shows which acts it returns in.",
  },
};

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Library() {
  const d = useData();
  const router = useRouter();
  const param = useSearchParams().get("tab");
  const kind = LIBRARY_KINDS.find((k) => k === param) ?? "characters";
  const { noun, prefix, empty, remove } = KIND[kind];
  const hash = useHashTarget();
  const [query, setQuery] = useState("");
  const [view, setView] = useState({ kind, hash });
  const [editing, setEditing] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<Draft | null>(null);

  // A leftover filter must not hide a new tab's items or a linked card.
  if (view.kind !== kind || view.hash !== hash) {
    setView({ kind, hash });
    setQuery("");
  }

  const items: Draft[] = d[kind].map(toDraft);
  const words = compareKey(query).split(" ").filter(Boolean);
  const shown = items.filter((x) => {
    const text = compareKey(
      [x.name, x.role, x.age, x.designNotes, x.voiceNotes, x.description, x.mood, x.meaning, x.doNotReuseReason, ...x.palette].join(" "),
    );
    return words.every((w) => text.includes(w));
  });
  const isNew = editing !== null && !items.some((x) => x.id === editing.id);
  const add = () => setEditing(toDraft({ id: newId(prefix), createdAt: new Date().toISOString() }));

  const save = (draft: Draft) => {
    const item = fromDraft(kind, draft);
    update((x) => (isNew ? addItem(x, kind, item as AppData[typeof kind][number]) : patchItem(x, kind, item.id, item)));
    toast(`${capital(noun)} ${isNew ? "added" : "saved"}`);
    if (isNew) setQuery("");
    setEditing(null);
  };

  return (
    <>
      <PageHeader
        bn="চরিত্র ও উপকরণ"
        title="Library"
        intro="Characters, places and symbolic objects, kept consistent across every story."
        actions={
          <Button variant="primary" onClick={add}>
            <Icon name="plus" /> Add {noun}
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <Segmented
          label="Library section"
          value={kind}
          onValue={(tab) => router.replace(`/library?tab=${tab}`, { scroll: false })}
          options={LIBRARY_KINDS.map((k) => ({ value: k, label: `${KIND[k].tab} (${d[k].length})` }))}
        />
        {items.length > 0 && (
          <TextField className="w-full sm:w-72" type="search" label={`Filter ${noun}s`} placeholder={kind === "symbols" ? "Name or notes" : "Name, notes or colour"} value={query} onValue={setQuery} />
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState title={`No ${noun}s yet`} action={<Button variant="primary" onClick={add}>Add your first {noun}</Button>}>
          {empty}
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState title={`No ${noun} matches this filter`} action={<Button onClick={() => setQuery("")}>Clear filter</Button>} />
      ) : (
        <ul className={kind === "symbols" ? "grid gap-4 lg:grid-cols-2" : "grid gap-4 md:grid-cols-2 xl:grid-cols-3"}>
          {shown.map((x) => (
            <LibraryCard
              key={x.id}
              kind={kind}
              item={x}
              usage={usageOf(d.stories, kind, x.id)}
              storyCount={d.stories.length}
              found={x.id === hash}
              onEdit={() => setEditing(x)}
              onDelete={() => setDeleting(x)}
            />
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={`${isNew ? "Add" : "Edit"} ${noun}`}>
        {editing && (
          <LibraryForm key={editing.id} kind={kind} noun={noun} initial={editing} onSave={save} onCancel={() => setEditing(null)} />
        )}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete “${deleting?.name || "Unnamed"}”?`}
        confirmLabel={`Delete ${noun}`}
        onConfirm={() => deleting && updateWithUndo(`${capital(noun)} deleted`, (x) => remove(x, deleting.id))}
      >
        {deleting && <Affected kind={kind} usage={usageOf(d.stories, kind, deleting.id)} />}
      </ConfirmDialog>
    </>
  );
}

const KEPT: Record<LibraryKind, string> = {
  characters: "The scenes stay, and dialogue lines keep the name as plain text.",
  locations: "The scenes stay, without a location.",
  symbols: "The scenes and acts stay, but the object is cleared from them, including the symbol fields of the beat sheet.",
};

function Affected({ kind, usage }: { kind: LibraryKind; usage: Usage[] }) {
  if (usage.length === 0) return <p>No story uses it. You can undo right after.</p>;
  return (
    <>
      <p>It is removed from:</p>
      <ul className="my-2 list-disc pl-5 text-text">
        {usage.map((u) => (
          <li key={u.story.id}>
            {u.story.title || "Untitled story"}: {plural(u.scenes, "scene")}
            {kind === "symbols" && `, ${plural(u.acts.length, "act")}`}
          </li>
        ))}
      </ul>
      <p>{KEPT[kind]} You can undo right after.</p>
    </>
  );
}
