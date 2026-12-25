"use client";

import { useState } from "react";
import { usageOf, type LibraryKind } from "@/components/library/usage";
import { Bn, Button, Icon, SelectField, TextArea, TextField, cx } from "@/components/ui";
import { paceFor, sceneSeconds } from "@/lib/duration";
import type { Scene, Story } from "@/lib/schema";
import { useData } from "@/lib/store";
import { formatDuration, parseDuration } from "@/lib/time";
import { SceneLines } from "./scenes-lines";
import { deleteScene, duplicateScene, focusSoon, inScene, patchScene } from "./scenes-ops";

/** The schema refuses anything longer. */
const MAX_SECONDS = 7200;

const NOUN: Record<LibraryKind, string> = { characters: "character", locations: "location", symbols: "object" };

export function SceneEditor({
  storyId, scene, neighbourId, onOpen,
}: {
  storyId: string;
  scene: Scene;
  /** Takes focus when this scene is deleted. */
  neighbourId: string | null;
  onOpen: (id: string) => void;
}) {
  const d = useData();
  const story = d.stories.find((s) => s.id === storyId);
  if (!story) return null;
  const pace = paceFor(story, d.settings);
  const patch = (p: Partial<Scene>) => patchScene(storyId, scene.id, p);

  return (
    <div className="space-y-5 border-t border-line px-3 py-5 sm:px-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]">
        <TextField className="sm:col-span-2 lg:col-span-1" label="Title · শিরোনাম" data-title value={scene.title} onValue={(title) => patch({ title })} />
        <SelectField
          label="Act · পর্ব"
          value={story.acts.some((a) => a.id === scene.actId) ? (scene.actId as string) : ""}
          onValue={(v) => patch({ actId: v || null })}
          options={[
            { value: "", label: "No act" },
            ...story.acts.map((a, i) => ({ value: a.id, label: `${i + 1}. ${a.titleBn || a.titleEn || "Untitled act"}` })),
          ]}
        />
        <DurationField
          value={scene.durationOverride}
          estimate={sceneSeconds({ durationOverride: null, lines: scene.lines }, pace)}
          onValue={(durationOverride) => patch({ durationOverride })}
        />
      </div>

      <TextArea
        label="Visual · দৃশ্যের বর্ণনা"
        placeholder="Camera, action, light"
        rows={2}
        value={scene.visual}
        onValue={(visual) => patch({ visual })}
      />

      <SceneLines storyId={storyId} scene={scene} characters={d.characters} pace={pace} />

      <PickMany
        kind="characters"
        legend="Characters present"
        items={d.characters}
        picked={scene.characterIds}
        stories={d.stories}
        storyId={storyId}
        onPicked={(characterIds) => patch({ characterIds })}
      />

      <div>
        <SelectField
          className="sm:max-w-sm"
          label="Location · জায়গা"
          value={d.locations.some((l) => l.id === scene.locationId) ? (scene.locationId as string) : ""}
          onValue={(v) => patch({ locationId: v || null })}
          options={[{ value: "", label: "No location" }, ...d.locations.map((l) => ({ value: l.id, label: l.name || "Unnamed" }))]}
        />
        <ReuseWarnings kind="locations" items={d.locations.filter((l) => l.id === scene.locationId)} stories={d.stories} storyId={storyId} />
      </div>

      <PickMany
        kind="symbols"
        legend="Symbolic objects in shot"
        items={d.symbols}
        picked={scene.symbolIds}
        stories={d.stories}
        storyId={storyId}
        onPicked={(symbolIds) => patch({ symbolIds })}
      />

      <div className="flex flex-wrap gap-2">
        <Button
          small
          onClick={() => {
            const id = duplicateScene(storyId, scene.id);
            onOpen(id);
            focusSoon(() => inScene(id, "[data-title]"));
          }}
        >
          <Icon name="copy" className="size-4" /> Duplicate scene
        </Button>
        <Button
          small
          variant="ghost"
          onClick={() => {
            deleteScene(storyId, scene.id);
            focusSoon(() =>
              neighbourId ? inScene(neighbourId, "[data-toggle]") : document.getElementById("add-scene"),
            );
          }}
        >
          <Icon name="trash" className="size-4" /> Delete scene
        </Button>
      </div>
    </div>
  );
}

function DurationField({
  value, estimate, onValue,
}: {
  value: number | null;
  estimate: number;
  onValue: (v: number | null) => void;
}) {
  /** `from` is the value before typing: an unreadable entry falls back to it. */
  const [draft, setDraft] = useState<{ text: string; from: number | null } | null>(null);
  const read = (text: string): number | null | undefined => {
    if (text.trim() === "") return null;
    const n = parseDuration(text);
    return n === null || n > MAX_SECONDS ? undefined : n;
  };
  const bad = draft !== null && read(draft.text) === undefined;
  return (
    <TextField
      label="Duration (m:ss or seconds)"
      hint={value === null ? `Estimated from the lines: ${formatDuration(estimate)}.` : `Set by hand. The lines estimate ${formatDuration(estimate)}; clear to use that.`}
      error={bad ? "Use m:ss or seconds, up to 2:00:00." : null}
      autoComplete="off"
      placeholder={formatDuration(estimate)}
      inputClassName="tabular-nums"
      value={draft?.text ?? (value === null ? "" : formatDuration(value))}
      onValue={(text) => {
        const from = draft ? draft.from : value;
        setDraft({ text, from });
        const n = read(text);
        onValue(n === undefined ? from : n);
      }}
      // An unreadable entry stays visible with its error instead of vanishing.
      onBlur={() => !bad && setDraft(null)}
    />
  );
}

type Item = { id: string; name: string; doNotReuse: boolean };

function PickMany({
  kind, legend, items, picked, stories, storyId, onPicked,
}: {
  kind: "characters" | "symbols";
  legend: string;
  items: Item[];
  picked: string[];
  stories: Story[];
  storyId: string;
  onPicked: (ids: string[]) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-muted">{legend}</legend>
      {items.length === 0 ? (
        <p className="text-sm text-muted">None in the library yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {items.map((x) => {
            const on = picked.includes(x.id);
            return (
              <button
                key={x.id}
                type="button"
                aria-pressed={on}
                onClick={() => onPicked(on ? picked.filter((id) => id !== x.id) : [...picked, x.id])}
                className={cx(
                  "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-lg border px-3 py-1 text-left transition-colors",
                  on ? "border-accent bg-accent/15" : "border-control/60 text-muted hover:bg-hover hover:text-text",
                )}
              >
                <Icon name={on ? "check" : "plus"} className={cx("size-4", on && "text-accent")} />
                <Bn className="min-w-0 break-words">{x.name || "Unnamed"}</Bn>
                {x.doNotReuse && (
                  <>
                    <Icon name="lock" className="size-4" />
                    <span className="sr-only">Do not reuse</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
      <ReuseWarnings kind={kind} items={items.filter((x) => picked.includes(x.id))} stories={stories} storyId={storyId} />
    </fieldset>
  );
}

function ReuseWarnings({ kind, items, stories, storyId }: { kind: LibraryKind; items: Item[]; stories: Story[]; storyId: string }) {
  const others = stories.filter((s) => s.id !== storyId);
  const clashes = items
    .filter((x) => x.doNotReuse)
    .map((x) => ({ x, used: usageOf(others, kind, x.id) }))
    .filter((c) => c.used.length > 0);
  return (
    <div role="status">
      {clashes.map(({ x, used }) => (
        <p key={x.id} className="mt-2 flex items-start gap-2 text-sm text-warn">
          <Icon name="warn" className="mt-0.5 size-4" />
          <span className="min-w-0 break-words">
            <Bn>{x.name || "Unnamed"}</Bn> is marked do not reuse and already appears in{" "}
            <Bn>{used.map((u) => u.story.title || "Untitled story").join(", ")}</Bn>. Pick another {NOUN[kind]}.
          </span>
        </p>
      ))}
    </div>
  );
}
