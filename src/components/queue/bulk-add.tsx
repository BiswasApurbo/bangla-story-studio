"use client";

import { useDeferredValue, useState } from "react";
import { findDuplicates } from "@/lib/duplicates";
import { newId } from "@/lib/ids";
import type { ContentTag, QueueItem, VideoKind } from "@/lib/schema";
import { updateWithUndo, useData } from "@/lib/store";
import { Bn, Button, Checkbox, Icon, SelectField, TextArea } from "../ui";
import { DuplicateNotes, kindOptions, plural, tagOptions } from "./shared";

export function BulkAddForm({ channelId: initialChannel, onClose }: { channelId: string | null; onClose: () => void }) {
  const d = useData();
  const [text, setText] = useState("");
  const [channelId, setChannelId] = useState(initialChannel ?? d.channels[0]?.id ?? "");
  const [kind, setKind] = useState<VideoKind>("short");
  const [contentTag, setContentTag] = useState<ContentTag>("general");
  const [kids, setKids] = useState<boolean | null>(null);
  const [tried, setTried] = useState(false);
  const madeForKids = kids ?? d.channels.find((c) => c.id === channelId)?.madeForKidsDefault ?? false;
  const titles = splitTitles(text);

  const add = () => {
    const items = makeItems(titles, { channelId, kind, madeForKids, contentTag });
    updateWithUndo(`${plural(items.length, "video")} added to the queue`, (x) => ({ ...x, queue: [...x.queue, ...items] }));
    onClose();
  };

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (titles.length > 0 && channelId) add();
      }}
    >
      <TextArea
        className="sm:col-span-2"
        label="Titles · শিরোনাম"
        hint="One title per line. The first line goes first in the queue."
        error={tried && titles.length === 0 ? "Paste at least one title." : null}
        rows={6}
        value={text}
        onValue={setText}
        autoFocus
      />
      <SelectField
        label="Channel · চ্যানেল"
        value={channelId}
        onValue={setChannelId}
        options={d.channels.map((c) => ({ value: c.id, label: c.name || "Unnamed channel" }))}
      />
      <SelectField label="Kind" value={kind} onValue={setKind} options={kindOptions} />
      <SelectField
        label="Content"
        value={contentTag}
        onValue={setContentTag}
        options={tagOptions}
        hint={contentTag !== "general" && !madeForKids ? "Consider made for kids for this content." : undefined}
      />
      <div className="self-end">
        <Checkbox
          label="Made for kids"
          hint={kids === null ? "Follows the channel's default." : undefined}
          checked={madeForKids}
          onValue={setKids}
        />
      </div>
      <Warnings text={useDeferredValue(text)} channelId={channelId} />
      <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary">
          {titles.length > 0 ? `Add ${plural(titles.length, "video")}` : "Add videos"}
        </Button>
      </div>
    </form>
  );
}

/** One millisecond apart, so oldest-first keeps the pasted order. */
function makeItems(titles: string[], shared: Pick<QueueItem, "channelId" | "kind" | "madeForKids" | "contentTag">): QueueItem[] {
  const start = Date.now();
  return titles.map((title, i) => ({
    ...shared, id: newId("q"), storyId: null, title, status: "queued", scheduledDate: null, uploadedAt: null,
    liveAt: null, url: "", notes: "", demo: false, createdAt: new Date(start + i).toISOString(),
  }));
}

function splitTitles(text: string): string[] {
  return text.split(/\r?\n/).filter((line) => line.trim() !== "");
}

function Warnings({ text, channelId }: { text: string; channelId: string }) {
  const d = useData();
  const titles = splitTitles(text);
  const pasted = titles.map((title, i) => ({ id: `line-${i}`, title, channelId }) as QueueItem);
  const rows = titles
    .map((title, i) => ({
      title,
      line: i + 1,
      saved: findDuplicates(title, d.queue, { channelId }),
      // Only earlier lines, so a repeated pair is reported once.
      inPaste: findDuplicates(title, pasted.slice(0, i)),
    }))
    .filter((r) => r.saved.length > 0 || r.inPaste.length > 0);
  return (
    <div aria-live="polite" className="sm:col-span-2">
      {rows.length > 0 && (
        <>
          <p className="text-sm font-semibold">
            {plural(rows.length, "title")} may be a repeat. You can still add {rows.length === 1 ? "it" : "them"}.
          </p>
          <ul className="mt-2 space-y-3">
            {rows.map((r) => (
              <li key={r.line} className="space-y-1">
                <p className="text-sm break-words">
                  {r.line}. <Bn>{r.title}</Bn>
                </p>
                {r.inPaste.length > 0 && (
                  <p className="flex items-start gap-2 text-sm text-warn">
                    <Icon name="warn" className="mt-1 size-4" />
                    {r.inPaste[0].level === "exact" ? "Same as" : "Similar to"} title {Number(r.inPaste[0].item.id.slice(5)) + 1} above
                  </p>
                )}
                <DuplicateNotes hits={r.saved} channels={d.channels} linked={false} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
