"use client";

import Link from "next/link";
import type { DuplicateHit } from "@/lib/duplicates";
import { useNow } from "@/lib/now";
import { capStatus, orderQueue, todaysPlan } from "@/lib/queue";
import type { Channel, QueueItem } from "@/lib/schema";
import { useData } from "@/lib/store";
import { dateKey, diffDays } from "@/lib/time";
import { CapBadge, CapMeter, LimitButton } from "../cap";
import { Badge, Bn, Button, DemoBadge, Icon, IconButton, cx } from "../ui";
import {
  DuplicateNotes, KidsToggle, KindBadge, ScheduleInput, TagBadge, plural, titleOf, useDuplicates, type ItemActions,
} from "./shared";

export function QueueView({
  channels, actions, hash, onAdd,
}: {
  channels: Channel[];
  actions: ItemActions;
  hash: string;
  onAdd: () => void;
}) {
  const d = useData();
  const now = useNow();
  const today = dateKey(now);
  const duplicates = useDuplicates(d.queue);

  return (
    <div className="space-y-12">
      {channels.map((c) => {
        const items = d.queue.filter((q) => q.channelId === c.id);
        const status = capStatus(c, items, now);
        const queue = orderQueue(items);
        const plan = new Set(todaysPlan(c, items, now).map((q) => q.id));
        return (
          <section key={c.id} aria-labelledby={`queue-${c.id}`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="size-3 shrink-0 rounded-full" style={{ background: `var(--series-${c.colorSlot})` }} />
              <h2 id={`queue-${c.id}`} tabIndex={-1} className="min-w-0 text-xl break-words">
                <Bn>{c.name || "Unnamed channel"}</Bn>
              </h2>
              <CapBadge status={status} />
              <span className="text-sm text-muted">{queue.length} queued</span>
              <div className="ml-auto">
                <LimitButton channel={c} limited={status.state === "limited"} />
              </div>
            </div>
            <div className="mt-3 max-w-sm">
              <CapMeter status={status} />
            </div>
            {queue.length === 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-muted">
                <p>Nothing queued on this channel.</p>
                <Button small onClick={onAdd}>
                  Add video
                </Button>
              </div>
            ) : (
              <ol className="mt-4 divide-y divide-line border-y border-line">
                {queue.map((item, i) => (
                  <QueueRow
                    key={item.id}
                    item={item}
                    position={i + 1}
                    planned={plan.has(item.id)}
                    today={today}
                    hits={duplicates.get(item.id) ?? []}
                    channels={d.channels}
                    storyTitle={d.stories.find((s) => s.id === item.storyId)?.title}
                    found={hash === item.id}
                    actions={actions}
                  />
                ))}
              </ol>
            )}
          </section>
        );
      })}
    </div>
  );
}

function QueueRow({
  item, position, planned, today, hits, channels, storyTitle, found, actions,
}: {
  item: QueueItem;
  position: number;
  planned: boolean;
  today: string;
  hits: DuplicateHit[];
  channels: Channel[];
  storyTitle: string | undefined;
  found: boolean;
  actions: ItemActions;
}) {
  const late = item.scheduledDate !== null && item.scheduledDate < today ? diffDays(item.scheduledDate, today) : 0;
  return (
    <li id={item.id} className={cx("flex gap-3 py-4 sm:gap-4 sm:px-2", found && "animate-[found_2.4s_ease-out]")}>
      <span className={cx("w-6 shrink-0 text-right text-lg tabular-nums", planned ? "font-bold text-accent" : "text-muted")}>
        {position}
      </span>
      <div className="grid min-w-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_15rem] lg:grid-rows-[auto_1fr] lg:gap-x-6">
        <div className="min-w-0 space-y-2">
          <h3 className="text-lg break-words">
            <Bn>{titleOf(item)}</Bn>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {planned && (
              <Badge tone="accent">
                <Icon name="upload" className="size-4" /> Upload today
              </Badge>
            )}
            {late > 0 && (
              <Badge tone="bad">
                <Icon name="clock" className="size-4" /> Overdue by {plural(late, "day")}
              </Badge>
            )}
            <KindBadge kind={item.kind} />
            <TagBadge tag={item.contentTag} />
            <DemoBadge show={item.demo} />
          </div>
          {storyTitle !== undefined && item.storyId && (
            <p className="text-sm text-muted">
              Story:{" "}
              <Link href={`/stories/${item.storyId}`} className="text-text underline underline-offset-4">
                <Bn>{storyTitle || "Untitled story"}</Bn>
              </Link>
            </p>
          )}
          <DuplicateNotes hits={hits} channels={channels} />
          {item.notes && <p className="text-sm break-words whitespace-pre-wrap text-muted">{item.notes}</p>}
        </div>
        <div className="space-y-1 lg:row-span-2">
          <p className="text-sm text-muted">Scheduled date</p>
          <ScheduleInput item={item} />
          <KidsToggle item={item} />
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <Button small variant={planned ? "primary" : "secondary"} onClick={() => actions.setStatus(item, "uploaded")}>
            Mark uploaded
          </Button>
          <Button small onClick={() => actions.setStatus(item, "live")}>
            Mark live
          </Button>
          <IconButton label={`Edit ${titleOf(item)}`} onClick={() => actions.edit(item)}>
            <Icon name="edit" />
          </IconButton>
          <IconButton label={`Delete ${titleOf(item)}`} onClick={() => actions.remove(item)}>
            <Icon name="trash" />
          </IconButton>
        </div>
      </div>
    </li>
  );
}
