"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { addItem, patchStory } from "@/lib/actions";
import { actSymbolIds, completeness } from "@/lib/beats";
import { beatTotals, paceFor } from "@/lib/duration";
import { newId } from "@/lib/ids";
import { moveItem } from "@/lib/scenes";
import type { Act, AppData, Story, SymbolicObject } from "@/lib/schema";
import { getData, update, useData } from "@/lib/store";
import { blankAct } from "@/lib/templates";
import { compareKey } from "@/lib/text";
import { toast } from "@/lib/toast";
import { Bn, Button, Dialog, EmptyState, Icon, TextArea, TextField } from "../ui";
import { ActEditor, actToggleId } from "./act-editor";
import { BeatSummary, PhoneTotals } from "./beat-summary";
import { ExportScript } from "./export-script";
import { StoryDetails } from "./story-details";
import { SymbolTracker } from "./symbol-tracker";

export function BeatSheet() {
  const { id } = useParams<{ id: string }>();
  const d = useData();
  const story = d.stories.find((s) => s.id === id);
  return story ? <Builder key={id} story={story} data={d} /> : null;
}

/** Waits for React to put the element on screen before reaching for it. */
function afterRender(run: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(run));
}

function firstOpen(story: Story, data: AppData): Set<string> {
  const linked = story.acts.find((a) => `#${a.id}` === window.location.hash);
  const next = completeness(story, data.settings, data.symbols).acts.find((a) => !a.complete)?.act;
  const act = linked ?? next ?? story.acts[0];
  return new Set(act ? [act.id] : []);
}

function Builder({ story, data }: { story: Story; data: AppData }) {
  const [open, setOpen] = useState(() => firstOpen(story, data));
  const [added, setAdded] = useState<string | null>(null);
  const [symbolFor, setSymbolFor] = useState<{ actId: string; fieldKey: string | null } | null>(null);
  const [moved, setMoved] = useState("");

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, []);

  const pace = paceFor(story, data.settings);
  const totals = beatTotals(story.acts, pace);
  const result = completeness(story, data.settings, data.symbols);
  const storySymbolIds = new Set(story.acts.flatMap(actSymbolIds));
  const allOpen = story.acts.every((a) => open.has(a.id));

  const patch = (p: Partial<Story> | ((s: Story) => Story)) => update((d) => patchStory(d, story.id, p));
  const patchAct = (actId: string, p: Partial<Act> | ((a: Act) => Act)) =>
    patch((s) => ({
      ...s,
      acts: s.acts.map((a) => (a.id === actId ? (typeof p === "function" ? p(a) : { ...a, ...p }) : a)),
    }));
  const setActOpen = (actId: string, on: boolean) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (on) next.add(actId);
      else next.delete(actId);
      return next;
    });

  const jump = (actId: string) => {
    setActOpen(actId, true);
    window.history.replaceState(window.history.state, "", `#${actId}`);
    afterRender(() => {
      document.getElementById(actId)?.scrollIntoView({ block: "start" });
      document.getElementById(actToggleId(actId))?.focus({ preventScroll: true });
    });
  };

  const addAct = () => {
    const act = blankAct();
    patch((s) => ({ ...s, acts: [...s.acts, act] }));
    setAdded(act.id);
    setActOpen(act.id, true);
  };

  const moveAct = (act: Act, by: -1 | 1) => {
    const from = story.acts.findIndex((a) => a.id === act.id);
    const to = from + by;
    patch((s) => ({ ...s, acts: moveItem(s.acts, from, to) }));
    setMoved(`${act.titleBn || act.titleEn || "Act"} is now act ${to + 1} of ${story.acts.length}`);
    // At either end the pressed button turns off, so focus goes to the other one.
    const atEdge = to === 0 || to === story.acts.length - 1;
    const side = atEdge ? (by === 1 ? "up" : "down") : by === 1 ? "down" : "up";
    afterRender(() => {
      const button = document.getElementById(`${act.id}-${side}`);
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    });
  };

  const deleteAct = (act: Act) => {
    const index = story.acts.findIndex((a) => a.id === act.id);
    const neighbour = story.acts[index + 1] ?? story.acts[index - 1];
    const sceneIds = new Set(story.scenes.filter((s) => s.actId === act.id).map((s) => s.id));
    patch((s) => ({
      ...s,
      acts: s.acts.filter((a) => a.id !== act.id),
      scenes: s.scenes.map((x) => (sceneIds.has(x.id) ? { ...x, actId: null } : x)),
    }));
    // Puts back only this act, so anything typed since the delete is kept.
    const undo = () =>
      patch((s) => {
        if (s.acts.some((a) => a.id === act.id)) return s;
        return {
          ...s,
          acts: [...s.acts.slice(0, index), act, ...s.acts.slice(index)],
          scenes: s.scenes.map((x) => (sceneIds.has(x.id) && x.actId === null ? { ...x, actId: act.id } : x)),
        };
      });
    toast("Act deleted", { action: { label: "Undo", run: undo } });
    afterRender(() => document.getElementById(neighbour ? actToggleId(neighbour.id) : "add-act")?.focus());
  };

  const addSymbol = (symbol: SymbolicObject) => {
    if (!symbolFor) return;
    const { actId, fieldKey } = symbolFor;
    update((d) =>
      patchStory(addItem(d, "symbols", symbol), story.id, (s) => ({
        ...s,
        acts: s.acts.map((a) => {
          if (a.id !== actId) return a;
          return fieldKey === null
            ? { ...a, symbolIds: [...a.symbolIds, symbol.id] }
            : { ...a, fields: a.fields.map((f) => (f.key === fieldKey ? { ...f, value: symbol.id } : f)) };
        }),
      })),
    );
    setSymbolFor(null);
    toast("Object added to the library");
  };

  return (
    <>
      <PhoneTotals story={story} totals={totals} result={result} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
        <aside aria-label="Beat sheet summary" className="lg:sticky lg:top-0 lg:col-start-2 lg:row-start-1 lg:-mr-3 lg:max-h-dvh lg:self-start lg:overflow-y-auto lg:py-4 lg:pr-3 lg:pl-1">
          <BeatSummary story={story} totals={totals} result={result} pace={pace} onJump={jump} />
        </aside>

        <div className="min-w-0 space-y-10 lg:col-start-1 lg:row-start-1 lg:pt-4">
          <StoryDetails story={story} settings={data.settings} onChange={patch} />

          <section aria-labelledby="acts-title">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="acts-title" className="text-xl">
                <Bn>অঙ্ক</Bn> <span className="text-base font-normal text-muted">Acts</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {story.acts.length > 0 && (
                  <Button small variant="ghost" onClick={() => setOpen(new Set(allOpen ? [] : story.acts.map((a) => a.id)))}>
                    {allOpen ? "Collapse all" : "Expand all"}
                  </Button>
                )}
                <ExportScript story={story} />
              </div>
            </div>
            <p role="status" className="sr-only">{moved}</p>
            {story.acts.length === 0 && <EmptyState title="No acts left">Add an act to start writing.</EmptyState>}
            {result.acts.map(({ act, checks, complete }, i) => (
              <ActEditor
                key={act.id}
                act={act}
                index={i}
                count={story.acts.length}
                checks={checks}
                complete={complete}
                pace={pace}
                symbols={data.symbols}
                storySymbolIds={storySymbolIds}
                open={open.has(act.id)}
                startEditing={act.id === added}
                onToggle={() => setActOpen(act.id, !open.has(act.id))}
                onOpen={() => setActOpen(act.id, true)}
                onChange={(p) => patchAct(act.id, p)}
                onMove={(by) => moveAct(act, by)}
                onDelete={() => deleteAct(act)}
                onNewSymbol={(fieldKey) => setSymbolFor({ actId: act.id, fieldKey })}
              />
            ))}
            <div className="border-t border-line pt-4">
              <Button id="add-act" onClick={addAct}>
                <Icon name="plus" /> Add act
              </Button>
            </div>
          </section>

          <SymbolTracker acts={story.acts} symbols={data.symbols} />
        </div>
      </div>

      <Dialog open={symbolFor !== null} onClose={() => setSymbolFor(null)} title="Add a symbolic object">
        <NewSymbolForm onAdd={addSymbol} onCancel={() => setSymbolFor(null)} />
      </Dialog>
    </>
  );
}

function NewSymbolForm({ onAdd, onCancel }: { onAdd: (s: SymbolicObject) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [meaning, setMeaning] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() === "") return setError("Give the object a name.");
        if (getData().symbols.some((s) => compareKey(s.name) === compareKey(name))) {
          return setError("This object is already in the library. Pick it from the list.");
        }
        onAdd({
          id: newId("sym"), name, meaning, designNotes: "", doNotReuse: false, doNotReuseReason: "", demo: false,
          createdAt: new Date().toISOString(),
        });
      }}
    >
      <TextField
        label="Name · নাম" value={name} error={error} autoFocus required placeholder="যেমন: বাবার ভাঙা ছাতা"
        onValue={(v) => {
          setName(v);
          setError(null);
        }}
      />
      <TextArea label="What it stands for · কী বোঝায়" rows={2} value={meaning} onValue={setMeaning} />
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary">Add object</Button>
      </div>
    </form>
  );
}
