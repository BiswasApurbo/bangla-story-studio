"use client";

import { useState } from "react";
import { patchItem } from "@/lib/actions";
import type { Channel, QueueItem } from "@/lib/schema";
import { update, useData } from "@/lib/store";
import { formatDateTime } from "@/lib/time";
import { Badge, Bn, Button, ChannelTag, DemoBadge, EmptyState, Icon, IconButton, TextField, cx } from "../ui";
import { KidsToggle, KindBadge, TagBadge, titleOf, type ItemActions } from "./shared";

const PAGE = 30;

export function UploadedView({ items, actions, hash }: { items: QueueItem[]; actions: ItemActions; hash: string }) {
  const d = useData();
  const [limit, setLimit] = useState(PAGE);
  const time = (q: QueueItem) => Date.parse(q.uploadedAt ?? q.liveAt ?? q.createdAt);
  const done = items.filter((q) => q.status !== "queued").sort((a, b) => time(b) - time(a));
  // A linked row must be on the page, however old it is.
  const shown = done.slice(0, Math.max(limit, done.findIndex((q) => q.id === hash) + 1));

  return (
    <section aria-labelledby="uploaded-heading">
      <h2 id="uploaded-heading" tabIndex={-1} className="mb-1 text-xl">
        Uploaded and live
      </h2>
      {done.length === 0 ? (
        <EmptyState title="No uploads yet">Mark a video as uploaded in the queue and it moves here.</EmptyState>
      ) : (
        <>
          <p className="mb-4 text-muted">
            Uploaded means it is on YouTube but not public yet. Only live videos can go on to TikTok.
          </p>
          <ul className="divide-y divide-line border-y border-line">
            {shown.map((q) => (
              <UploadedRow
                key={q.id}
                item={q}
                channel={d.channels.find((c) => c.id === q.channelId)}
                found={hash === q.id}
                actions={actions}
              />
            ))}
          </ul>
          {shown.length < done.length && (
            <Button className="mt-4" onClick={() => setLimit(shown.length + PAGE)}>
              Show more ({done.length - shown.length} left)
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function UploadedRow({
  item, channel, found, actions,
}: {
  item: QueueItem;
  channel: Channel | undefined;
  found: boolean;
  actions: ItemActions;
}) {
  return (
    <li id={item.id} className={cx("grid gap-x-6 gap-y-3 py-4 sm:px-2 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]", found && "animate-[found_2.4s_ease-out]")}>
      <div className="min-w-0 space-y-2">
        <h3 className="text-lg break-words">
          <Bn>{titleOf(item)}</Bn>
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {item.status === "live" ? (
            <Badge tone="good">
              <Icon name="check" className="size-4" /> Live
            </Badge>
          ) : (
            <Badge tone="info">
              <Icon name="upload" className="size-4" /> Uploaded, not public
            </Badge>
          )}
          <KindBadge kind={item.kind} />
          <TagBadge tag={item.contentTag} />
          <DemoBadge show={item.demo} />
          <ChannelTag channel={channel} />
        </div>
        <p className="text-sm text-muted">
          {item.uploadedAt ? `Uploaded ${formatDateTime(item.uploadedAt)}` : "Upload time not recorded"}
          {item.liveAt && `. Live since ${formatDateTime(item.liveAt)}`}
        </p>
        {item.notes && <p className="text-sm break-words whitespace-pre-wrap text-muted">{item.notes}</p>}
      </div>
      <div className="min-w-0 lg:row-span-2">
        <LinkField item={item} />
        <KidsToggle item={item} />
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {item.status === "uploaded" ? (
          <Button small variant="primary" onClick={() => actions.setStatus(item, "live")}>
            Mark live
          </Button>
        ) : (
          <Button small onClick={() => actions.setStatus(item, "uploaded")}>
            Not public yet
          </Button>
        )}
        <Button small onClick={() => actions.setStatus(item, "queued")}>
          Back to queue
        </Button>
        <IconButton label={`Edit ${titleOf(item)}`} onClick={() => actions.edit(item)}>
          <Icon name="edit" />
        </IconButton>
        <IconButton label={`Delete ${titleOf(item)}`} onClick={() => actions.remove(item)}>
          <Icon name="trash" />
        </IconButton>
      </div>
    </li>
  );
}

/** Saves only complete links; an unfinished one stays in the box with a message. */
function LinkField({ item }: { item: QueueItem }) {
  const [draft, setDraft] = useState<string | null>(null);
  const bad = draft !== null && !/^(https?:\/\/\S+)?$/i.test(draft.trim());
  return (
    <div className="flex items-start gap-1">
      <TextField
        className="flex-1"
        label="YouTube link"
        aria-label={`YouTube link for ${titleOf(item)}`}
        inputMode="url"
        placeholder="https://"
        value={draft ?? item.url}
        error={bad ? "Not saved yet. Use a full link that starts with https://" : null}
        onValue={(v) => {
          setDraft(v);
          const url = v.trim();
          if (/^(https?:\/\/\S+)?$/i.test(url)) update((d) => patchItem(d, "queue", item.id, { url }));
        }}
        onBlur={() => {
          if (!bad) setDraft(null);
        }}
      />
      {item.url && !bad && (
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${titleOf(item)} on YouTube`}
          title="Open on YouTube"
          className="mt-8 inline-grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-text"
        >
          <Icon name="link" />
        </a>
      )}
    </div>
  );
}
