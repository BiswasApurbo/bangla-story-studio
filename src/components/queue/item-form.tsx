"use client";

import { useState } from "react";
import { addItem, patchItem } from "@/lib/actions";
import { findDuplicates } from "@/lib/duplicates";
import { newId } from "@/lib/ids";
import { useNow } from "@/lib/now";
import { overbookedDays } from "@/lib/queue";
import type { QueueItem, VideoKind } from "@/lib/schema";
import { update, useData } from "@/lib/store";
import { dateKey } from "@/lib/time";
import { toast } from "@/lib/toast";
import { Button, Checkbox, SelectField, TextArea, TextField } from "../ui";
import { DuplicateNotes, kindOptions, tagOptions } from "./shared";

/** Moves a timestamp to another calendar day and keeps its time; the same day returns it untouched. */
function onDay(isoValue: string, day: string): string {
  const at = new Date(isoValue);
  if (dateKey(at) === day) return isoValue;
  const [y, m, d] = day.split("-").map(Number);
  at.setFullYear(y, m - 1, d);
  return at.toISOString();
}

const dayOf = (isoValue: string | null) => (isoValue ? dateKey(new Date(isoValue)) : "");

export function ItemForm({
  item, storyId, kind, channelId, onClose,
}: {
  /** Undefined when adding. */
  item: QueueItem | undefined;
  storyId: string | null;
  kind: VideoKind;
  channelId: string | null;
  onClose: () => void;
}) {
  const d = useData();
  const now = useNow();
  const today = dateKey(now);
  const [f, setF] = useState(() => {
    if (item) return { ...item, storyId: item.storyId ?? "", scheduledDate: item.scheduledDate ?? "" };
    const story = d.stories.find((s) => s.id === storyId);
    const known = [story?.channelId, channelId].find((id) => d.channels.some((c) => c.id === id));
    return {
      channelId: known ?? d.channels[0]?.id ?? "", storyId: story?.id ?? "", title: story?.title ?? "", kind,
      contentTag: "general" as QueueItem["contentTag"], scheduledDate: "", url: "", notes: "",
    };
  });
  /** null = still following the channel's default. */
  const [kids, setKids] = useState<boolean | null>(item ? item.madeForKids : null);
  const [readyDay, setReadyDay] = useState(item ? dayOf(item.createdAt) : today);
  const [uploadedDay, setUploadedDay] = useState(dayOf(item?.uploadedAt ?? null));
  const [liveDay, setLiveDay] = useState(dayOf(item?.liveAt ?? null));
  const [tried, setTried] = useState(false);

  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const channel = d.channels.find((c) => c.id === f.channelId);
  const madeForKids = kids ?? channel?.madeForKidsDefault ?? false;
  const hits = findDuplicates(f.title, d.queue, { excludeId: item?.id, channelId: f.channelId });
  const url = f.url.trim();

  const errors = {
    title: f.title.trim() === "" ? "Give the video a title." : null,
    url: /^(https?:\/\/\S+)?$/i.test(url) ? null : "Use a full link that starts with https://",
    ready: readyDay === "" ? "Pick the day the video was ready." : null,
    uploaded: item?.uploadedAt && (uploadedDay === "" || uploadedDay > today) ? "Pick today or an earlier day." : null,
    live:
      item?.liveAt && (liveDay === "" || liveDay > today)
        ? "Pick today or an earlier day."
        : item?.liveAt && item.uploadedAt && liveDay < uploadedDay
          ? "This is before the upload day."
          : null,
  };
  const show = (e: string | null) => (tried ? e : null);

  let overCap: number | undefined;
  if (channel && f.scheduledDate !== "" && (item?.status ?? "queued") === "queued") {
    const others = d.queue.filter((q) => q.channelId === channel.id && q.id !== item?.id);
    const probe = { status: "queued", scheduledDate: f.scheduledDate } as QueueItem;
    overCap = overbookedDays(channel, [...others, probe], now).get(f.scheduledDate < today ? today : f.scheduledDate);
  }

  const save = () => {
    const fields = {
      channelId: f.channelId, storyId: f.storyId || null, title: f.title, kind: f.kind, contentTag: f.contentTag,
      madeForKids, scheduledDate: f.scheduledDate || null, url, notes: f.notes,
    };
    if (item) {
      update((x) =>
        patchItem(x, "queue", item.id, (q) => ({
          ...q,
          ...fields,
          createdAt: onDay(q.createdAt, readyDay),
          uploadedAt: q.uploadedAt && uploadedDay ? onDay(q.uploadedAt, uploadedDay) : q.uploadedAt,
          liveAt: q.liveAt && liveDay ? onDay(q.liveAt, liveDay) : q.liveAt,
        })),
      );
    } else {
      update((x) =>
        addItem(x, "queue", {
          ...fields, id: newId("q"), status: "queued", uploadedAt: null, liveAt: null, demo: false,
          createdAt: onDay(new Date().toISOString(), readyDay),
        }),
      );
    }
    toast(item ? "Video saved" : "Video added to the queue");
    onClose();
  };

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (Object.values(errors).every((x) => x === null) && channel) save();
      }}
    >
      <div className="space-y-2 sm:col-span-2">
        <TextField label="Title · শিরোনাম" value={f.title} onValue={(title) => set({ title })} error={show(errors.title)} autoFocus required />
        <div aria-live="polite">
          <DuplicateNotes hits={hits} channels={d.channels} linked={false} />
        </div>
      </div>
      <SelectField
        label="Channel · চ্যানেল"
        value={f.channelId}
        onValue={(id) => set({ channelId: id })}
        options={d.channels.map((c) => ({ value: c.id, label: c.name || "Unnamed channel" }))}
      />
      <SelectField label="Kind" value={f.kind} onValue={(v) => set({ kind: v })} options={kindOptions} />
      <SelectField
        className="sm:col-span-2"
        label="Story · গল্প"
        value={f.storyId}
        onValue={(id) => {
          const story = d.stories.find((s) => s.id === id);
          set(story && f.title === "" ? { storyId: id, title: story.title } : { storyId: id });
        }}
        options={[{ value: "", label: "No story" }, ...d.stories.map((s) => ({ value: s.id, label: s.title || "Untitled story" }))]}
      />
      <SelectField
        label="Content"
        value={f.contentTag}
        onValue={(contentTag) => set({ contentTag })}
        options={tagOptions}
        hint={f.contentTag === "toddler" ? "Toddler videos are kept off TikTok." : undefined}
      />
      <div className="self-end">
        <Checkbox
          label="Made for kids"
          hint={kids === null ? "Follows the channel's default." : undefined}
          checked={madeForKids}
          onValue={setKids}
        />
      </div>
      {f.contentTag !== "general" && !madeForKids && (
        <div role="status" className="flex flex-wrap items-center gap-3 text-sm text-info sm:col-span-2">
          <span className="min-w-0">Content for children usually needs the made for kids setting on YouTube.</span>
          <Button small onClick={() => setKids(true)}>
            Set made for kids
          </Button>
        </div>
      )}
      <TextField type="date" label="Ready date" hint="Older videos go first." value={readyDay} onValue={setReadyDay} error={show(errors.ready)} />
      <TextField
        type="date"
        label="Scheduled date"
        hint={overCap && channel ? `That makes ${overCap} on this day. The cap is ${channel.dailyCap}.` : "Optional."}
        value={f.scheduledDate}
        onValue={(scheduledDate) => set({ scheduledDate })}
      />
      {item?.uploadedAt && (
        <TextField type="date" label="Uploaded on" hint="Decides which day's cap it counts towards." max={today} value={uploadedDay} onValue={setUploadedDay} error={show(errors.uploaded)} />
      )}
      {item?.liveAt && (
        <TextField type="date" label="Live since" max={today} value={liveDay} onValue={setLiveDay} error={show(errors.live)} />
      )}
      <TextField
        className="sm:col-span-2"
        label="YouTube link"
        inputMode="url"
        placeholder="https://"
        value={f.url}
        onValue={(v) => set({ url: v })}
        error={show(errors.url)}
      />
      <TextArea className="sm:col-span-2" label="Notes" rows={2} value={f.notes} onValue={(notes) => set({ notes })} />
      <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary">
          {item ? "Save video" : "Add to queue"}
        </Button>
      </div>
    </form>
  );
}
