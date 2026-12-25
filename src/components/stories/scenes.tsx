"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useHashTarget } from "@/components/library/hash";
import { plural } from "@/components/library/usage";
import {
  Button, ConfirmDialog, EmptyState, Icon, LinkButton, NumberField, Segmented, StitchMeter, copyText, cx, downloadFile,
} from "@/components/ui";
import { patchStory } from "@/lib/actions";
import { paceFor, rangeState, sceneSeconds, sceneTotals } from "@/lib/duration";
import { generateScenes, scenesToCsv, scenesToJson, scenesToMarkdown, type ExportContext } from "@/lib/scenes";
import { SCENE_STATUSES, type SceneStatus, type Story } from "@/lib/schema";
import { updateWithUndo, useData } from "@/lib/store";
import { slugify } from "@/lib/text";
import { formatDuration } from "@/lib/time";
import { toast } from "@/lib/toast";
import { STATUS_LABEL, blankScene, focusSoon, inScene, patchScenes } from "./scenes-ops";
import { SceneRow } from "./scenes-row";

type Filter = "all" | SceneStatus;

export function Scenes({ storyId }: { storyId: string }) {
  const d = useData();
  const story = d.stories.find((s) => s.id === storyId);
  const hash = useHashTarget();
  const [seenHash, setSeenHash] = useState("");
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState(25);
  const [confirming, setConfirming] = useState(false);
  const [spoken, setSpoken] = useState("");

  const onOpen = useCallback((id: string) => setOpen((s) => new Set(s).add(id)), []);
  const onToggle = useCallback(
    (id: string) =>
      setOpen((s) => {
        const next = new Set(s);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );
  const onMoved = useCallback((position: number) => setSpoken(`Moved to position ${position}`), []);

  if (hash !== seenHash) {
    setSeenHash(hash);
    if (hash) {
      onOpen(hash);
      setFilter("all");
    }
  }

  if (!story) return null;
  const pace = paceFor(story, d.settings);
  const totals = sceneTotals(story.scenes, pace);
  const actName = new Map(story.acts.map((a) => [a.id, a.titleBn || a.titleEn]));
  let clock = 0;
  const rows = story.scenes.map((scene, i) => {
    const seconds = sceneSeconds(scene, pace);
    const start = clock;
    clock += seconds;
    return { scene, number: i + 1, start, seconds };
  });
  const shown = filter === "all" ? rows : rows.filter((r) => r.scene.status === filter);

  const written = story.acts.filter((a) => a.content.trim() !== "");
  const waiting = written.filter((a) => !story.scenes.some((s) => s.actId === a.id));
  const inActs = story.scenes.filter((s) => s.actId !== null && actName.has(s.actId)).length;

  const build = (mode: "missing" | "replace") => {
    if (mode === "missing" && waiting.length === 0) {
      toast("Every written act already has scenes.");
      return;
    }
    const scenes = generateScenes(story, pace, d.characters, mode, target);
    const old = new Set(story.scenes.map((s) => s.id));
    const added = scenes.filter((s) => !old.has(s.id)).length;
    setFilter("all");
    updateWithUndo(`${plural(added, "scene")} built from the beat sheet`, (x) => patchStory(x, storyId, { scenes }));
  };

  const add = () => {
    const scene = blankScene();
    setFilter("all");
    onOpen(scene.id);
    patchScenes(storyId, (list) => [...list, scene]);
    focusSoon(() => inScene(scene.id, "[data-title]"));
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Shot list</h2>
        <div className="flex flex-wrap gap-2">
          {story.scenes.length > 0 && (
            <ExportMenu story={story} ctx={{ characters: d.characters, locations: d.locations, symbols: d.symbols, pace }} />
          )}
          <Button id="add-scene" onClick={add}>
            <Icon name="plus" /> Add scene
          </Button>
        </div>
      </div>

      <Summary story={story} totals={totals} />

      {written.length === 0 ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-y border-line py-4">
          <p className="min-w-0 text-muted">The beat sheet has no text yet, so there is nothing to build scenes from.</p>
          <LinkButton href={`/stories/${storyId}`}>Write the beat sheet</LinkButton>
        </div>
      ) : (
        <section aria-label="Build scenes" className="mb-6 flex flex-wrap items-start gap-x-4 gap-y-3 border-y border-line py-4">
          <NumberField className="w-44" label="Target seconds per scene" min={5} max={300} value={target} onValue={setTarget} />
          <div className="min-w-0 flex-[1_1_18rem] sm:pt-6">
            <div className="flex flex-wrap gap-2">
              <Button variant={waiting.length > 0 ? "primary" : "secondary"} onClick={() => build("missing")}>
                Build scenes from beat sheet
              </Button>
              {inActs > 0 && (
                <Button variant="danger" onClick={() => setConfirming(true)}>
                  Replace all
                </Button>
              )}
            </div>
            <p className="mt-2 text-sm text-muted">
              {waiting.length > 0
                ? `${plural(waiting.length, "written act")} without scenes. Existing scenes are kept, and the list is put in act order.`
                : "Every written act has scenes. New text in those acts is only picked up by Replace all."}
            </p>
          </div>
        </section>
      )}

      {story.scenes.length === 0 ? (
        <EmptyState title="No scenes yet">Build them from the beat sheet, or add the first one by hand.</EmptyState>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Filter by status"
              value={filter}
              onValue={setFilter}
              options={[
                { value: "all", label: `All ${totals.count}` },
                ...SCENE_STATUSES.map((s) => ({ value: s, label: `${STATUS_LABEL[s]} ${totals.byStatus[s]}` })),
              ]}
            />
            <p className="hidden text-sm text-muted lg:block">Alt + arrow up or down moves the scene you are in.</p>
          </div>
          {shown.length === 0 ? (
            <EmptyState title="No scenes with this status" action={<Button onClick={() => setFilter("all")}>Show all scenes</Button>} />
          ) : (
            <ol className="rounded-xl border border-line">
              {shown.map((r, i) => (
                <SceneRow
                  key={r.scene.id}
                  storyId={storyId}
                  {...r}
                  act={actName.get(r.scene.actId ?? "") ?? ""}
                  open={open.has(r.scene.id)}
                  found={r.scene.id === hash}
                  prevId={shown[i - 1]?.scene.id ?? null}
                  nextId={shown[i + 1]?.scene.id ?? null}
                  onToggle={onToggle}
                  onOpen={onOpen}
                  onMoved={onMoved}
                />
              ))}
            </ol>
          )}
        </>
      )}
      <p role="status" className="sr-only">{spoken}</p>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Replace all scenes?"
        confirmLabel="Replace scenes"
        onConfirm={() => build("replace")}
      >
        <p>
          This removes {plural(inActs, "scene")} with their visuals, durations, cast and statuses, then builds new ones
          from the beat sheet. Scenes that belong to no act stay. You can undo right after.
        </p>
      </ConfirmDialog>
    </>
  );
}

function Summary({ story, totals }: { story: Story; totals: ReturnType<typeof sceneTotals> }) {
  const { minSeconds: min, maxSeconds: max } = story;
  const { seconds, count } = totals;
  const state = rangeState(seconds, min, max);
  const wanted =
    min > 0 && max > 0
      ? `${formatDuration(min)} to ${formatDuration(max)}`
      : min > 0
        ? `at least ${formatDuration(min)}`
        : `up to ${formatDuration(max)}`;
  const verdict = {
    none: "No target length set for this story.",
    under: `${formatDuration(min - seconds)} short of the target, ${wanted}.`,
    in: `Inside the target, ${wanted}.`,
    over: `${formatDuration(seconds - max)} over the target, ${wanted}.`,
  }[state];
  const finished = totals.byStatus.rendered + totals.byStatus.uploaded;
  return (
    <section aria-label="Shot list totals" className="mb-6 grid gap-x-10 gap-y-5 md:grid-cols-2">
      <div>
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-display text-4xl font-bold tabular-nums">{formatDuration(seconds)}</span>
          <span className="text-muted">total runtime, {plural(count, "scene")}</span>
        </p>
        <p className={cx("mt-1", state === "in" ? "text-good" : state === "none" ? "text-muted" : "text-warn")}>{verdict}</p>
      </div>
      <div className="self-center">
        <p className="mb-2">
          <span className="font-semibold tabular-nums">{finished} of {count}</span> scenes finished
          <span className="text-muted tabular-nums"> ({formatDuration(totals.finishedSeconds)})</span>
        </p>
        <StitchMeter value={finished} max={count} label="Finished scenes" tone={count > 0 && finished === count ? "good" : "accent"} />
        <p className="mt-2 text-sm text-muted tabular-nums">
          {SCENE_STATUSES.map((s) => `${totals.byStatus[s]} ${STATUS_LABEL[s].toLowerCase()}`).join(", ")}
        </p>
      </div>
    </section>
  );
}

function ExportMenu({ story, ctx }: { story: Story; ctx: ExportContext }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, [open]);

  const save = (ext: string, content: string, type: string) => {
    const name = `${slugify(story.title, "story")}-scenes.${ext}`;
    downloadFile(name, content, type);
    toast(`${name} downloaded`);
  };
  const items: { label: string; icon: "download" | "copy"; run: () => void }[] = [
    { label: "Download Markdown", icon: "download", run: () => save("md", scenesToMarkdown(story, ctx), "text/markdown") },
    { label: "Download CSV", icon: "download", run: () => save("csv", scenesToCsv(story, ctx), "text/csv") },
    { label: "Download JSON", icon: "download", run: () => save("json", scenesToJson(story, ctx), "application/json") },
    { label: "Copy Markdown", icon: "copy", run: () => void copyText(scenesToMarkdown(story, ctx), "Shot list copied") },
  ];
  const close = () => {
    setOpen(false);
    box.current?.querySelector("button")?.focus();
  };
  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close();
      }}
    >
      <Button aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="download" /> Export
      </Button>
      {open && (
        <ul className="absolute top-full left-0 z-20 mt-2 w-60 rounded-xl border border-control/60 bg-raised p-1 shadow-xl sm:right-0 sm:left-auto">
          {items.map((x) => (
            <li key={x.label}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-hover"
                onClick={() => {
                  x.run();
                  close();
                }}
              >
                <Icon name={x.icon} className="size-4 text-muted" /> {x.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
