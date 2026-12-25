"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { addItem, deleteStory } from "@/lib/actions";
import { completeness } from "@/lib/beats";
import { beatTotals, paceFor, rangeState } from "@/lib/duration";
import { STORY_STAGES, type AppData, type Story, type StoryStage, type TemplateId } from "@/lib/schema";
import { update, updateWithUndo, useData } from "@/lib/store";
import { TEMPLATES, createStory, duplicateStory, getTemplate } from "@/lib/templates";
import { formatDateTime, formatDuration } from "@/lib/time";
import { toast } from "@/lib/toast";
import {
  Badge, Bn, Button, ChannelTag, ConfirmDialog, DemoBadge, Dialog, EmptyState, Icon, PageHeader, SelectField,
  StitchMeter, TextField, cx,
} from "../ui";
import { STAGE_LABEL, STAGE_OPTIONS, rangeAdvice, rangeText } from "./labels";

const NO_CHANNEL = "none";

export function StoryList() {
  const d = useData();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Story | null>(null);

  const rawChannel = params.get("channel") ?? "";
  const channel = rawChannel === NO_CHANNEL || d.channels.some((c) => c.id === rawChannel) ? rawChannel : "";
  const stage = STORY_STAGES.find((s) => s === params.get("stage")) ?? "";
  const setFilter = (key: "channel" | "stage", value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(next.size > 0 ? `${path}?${next}` : path, { scroll: false });
  };

  const shown = d.stories
    .filter((s) => channel === "" || (s.channelId ?? NO_CHANNEL) === channel)
    .filter((s) => stage === "" || s.stage === stage)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  const create = (title: string, channelId: string | null, templateId: TemplateId) => {
    const story = createStory({ title, channelId, templateId, now: new Date() });
    update((x) => addItem(x, "stories", story));
    setCreating(false);
    router.push(`/stories/${story.id}`);
  };

  return (
    <>
      <PageHeader
        bn="গল্প"
        title="Stories"
        intro="Plan each story act by act, then turn it into scenes."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" /> New story
          </Button>
        }
      />

      {d.stories.length === 0 ? (
        <EmptyState title="No stories yet" action={<Button variant="primary" onClick={() => setCreating(true)}>Start your first story</Button>}>
          Pick a template and it lays out the acts, with guidance and a target length for each.
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 grid gap-4 sm:max-w-xl sm:grid-cols-2">
            <SelectField
              label="Channel"
              value={channel}
              onValue={(v) => setFilter("channel", v)}
              options={[
                { value: "", label: "All channels" },
                ...d.channels.map((c) => ({ value: c.id, label: c.name || "Unnamed channel" })),
                { value: NO_CHANNEL, label: "No channel" },
              ]}
            />
            <SelectField<StoryStage | "">
              label="Stage"
              value={stage}
              onValue={(v) => setFilter("stage", v)}
              options={[{ value: "", label: "All stages" }, ...STAGE_OPTIONS]}
            />
          </div>
          <p role="status" className="mb-2 text-sm text-muted">
            {shown.length} of {d.stories.length} {d.stories.length === 1 ? "story" : "stories"}, recently updated first
          </p>
          {shown.length === 0 ? (
            <EmptyState title="No story matches these filters" action={<Button onClick={() => router.replace(path, { scroll: false })}>Clear filters</Button>} />
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {shown.map((s) => (
                <StoryRow
                  key={s.id}
                  story={s}
                  data={d}
                  onDelete={() => setDeleting(s)}
                  onDuplicate={() => {
                    update((x) => addItem(x, "stories", duplicateStory(s, new Date())));
                    toast("Story duplicated");
                  }}
                />
              ))}
            </ul>
          )}
        </>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title="New story" wide>
        <NewStoryForm
          channels={d.channels}
          initialChannel={channel === NO_CHANNEL ? "" : channel || (d.channels[0]?.id ?? "")}
          onCreate={create}
          onCancel={() => setCreating(false)}
        />
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete “${deleting?.title || "Untitled story"}”?`}
        confirmLabel="Delete story"
        onConfirm={() => deleting && updateWithUndo("Story deleted", (x) => deleteStory(x, deleting.id))}
      >
        <p>
          Its {deleting?.acts.length} acts and {deleting?.scenes.length} scenes go with it. Uploads and thumbnails made
          from it stay. You can undo right after.
        </p>
      </ConfirmDialog>
    </>
  );
}

function StoryRow({ story, data, onDuplicate, onDelete }: { story: Story; data: AppData; onDuplicate: () => void; onDelete: () => void }) {
  const template = getTemplate(story.templateId);
  const totals = beatTotals(story.acts, paceFor(story, data.settings));
  const state = rangeState(totals.seconds, story.minSeconds, story.maxSeconds);
  const { percent } = completeness(story, data.settings, data.symbols);
  const name = story.title || "Untitled story";
  return (
    <li className="grid gap-x-8 gap-y-3 py-5 lg:grid-cols-[minmax(0,1fr)_16rem_auto] lg:items-center">
      <div className="min-w-0">
        <h2 className="text-xl break-words">
          <Link href={`/stories/${story.id}`} className="rounded hover:text-accent">
            <Bn>{name}</Bn>
          </Link>
        </h2>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <ChannelTag channel={data.channels.find((c) => c.id === story.channelId)} />
          <Badge tone={story.stage === "published" ? "good" : "neutral"}>{STAGE_LABEL[story.stage]}</Badge>
          <DemoBadge show={story.demo} />
        </div>
        <p className="mt-1.5 text-sm text-muted">
          {template.nameEn} · {story.scenes.length} {story.scenes.length === 1 ? "scene" : "scenes"} · updated {formatDateTime(story.updatedAt)}
        </p>
      </div>
      <div className="min-w-0 text-sm">
        <p className="flex justify-between gap-3">
          <span>{percent}% complete</span>
          <span className="text-muted tabular-nums">{totals.words.toLocaleString("en")} words</span>
        </p>
        <StitchMeter className="my-2" value={percent} max={100} label={`${name}: percent complete`} tone={percent === 100 ? "good" : "accent"} />
        <p className="tabular-nums">
          {formatDuration(totals.seconds)} <span className="text-muted">of {rangeText(story.minSeconds, story.maxSeconds)}</span>
        </p>
        {state !== "none" && (
          <p className={cx({ under: "text-warn", in: "text-good", over: "text-bad" }[state])}>
            {rangeAdvice(state, totals.seconds, story.minSeconds, story.maxSeconds)}
          </p>
        )}
      </div>
      <div className="flex gap-1 lg:flex-col lg:items-start">
        <Button small variant="ghost" onClick={onDuplicate} aria-label={`Duplicate ${name}`}>
          <Icon name="copy" className="size-4" /> Duplicate
        </Button>
        <Button small variant="ghost" onClick={onDelete} aria-label={`Delete ${name}`}>
          <Icon name="trash" className="size-4" /> Delete
        </Button>
      </div>
    </li>
  );
}

function NewStoryForm({
  channels, initialChannel, onCreate, onCancel,
}: {
  channels: AppData["channels"];
  initialChannel: string;
  onCreate: (title: string, channelId: string | null, templateId: TemplateId) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [channelId, setChannelId] = useState(initialChannel);
  const [templateId, setTemplateId] = useState<TemplateId>("family");
  const [tried, setTried] = useState(false);
  const group = useId();
  const missing = title.trim() === "";
  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (missing) {
          e.currentTarget.querySelector("input")?.focus();
          return;
        }
        onCreate(title, channelId || null, templateId);
      }}
    >
      <TextField
        label="Title · শিরোনাম" value={title} onValue={setTitle} autoFocus required
        hint="A working title is fine." error={tried && missing ? "Give the story a title." : null}
      />
      <SelectField
        label="Channel · চ্যানেল"
        value={channelId}
        onValue={setChannelId}
        options={[{ value: "", label: "No channel" }, ...channels.map((c) => ({ value: c.id, label: c.name || "Unnamed channel" }))]}
      />
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium text-muted">Template · ছাঁচ</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <label
              key={t.id}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 hover:bg-hover has-checked:border-accent has-checked:bg-raised"
            >
              <input
                type="radio"
                name={group}
                checked={templateId === t.id}
                onChange={() => setTemplateId(t.id)}
                className="mt-1 size-5 shrink-0 accent-accent"
              />
              <span className="min-w-0">
                <Bn className="block font-display text-lg leading-snug font-semibold">{t.nameBn}</Bn>
                <span className="block">{t.nameEn}</span>
                <span className="mt-1 block text-sm text-muted">{t.description}</span>
                <span className="mt-1 block text-sm tabular-nums">
                  {t.acts.length} acts · {rangeText(t.minSeconds, t.maxSeconds)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary">Create story</Button>
      </div>
    </form>
  );
}
