"use client";

import { useState } from "react";
import { useNow } from "@/lib/now";
import { autoPlan, orderQueue, overbookedDays, uploadsOn } from "@/lib/queue";
import type { Channel, QueueItem } from "@/lib/schema";
import { getData, updateWithUndo } from "@/lib/store";
import { addDays, dateKey, formatDay } from "@/lib/time";
import { toast } from "@/lib/toast";
import { Badge, Bn, Button, ChannelTag, Icon, IconButton, cx } from "../ui";
import { KindBadge, ScheduleInput, focusSoon, plural, titleOf, type ItemActions } from "./shared";

const SPAN = 14;

function planUndated(channel: Channel) {
  const now = new Date();
  const items = getData().queue.filter((q) => q.channelId === channel.id);
  const plan = autoPlan(channel, items, now);
  if (plan.size === 0) {
    toast("Nothing was planned, because this channel's daily cap is 0.", { tone: "error" });
    return;
  }
  const days = [...plan.values()].sort();
  const first = formatDay(days[0]);
  const last = formatDay(days[days.length - 1]);
  updateWithUndo(
    `Planned ${plural(plan.size, "video")}${first === last ? ` for ${first}` : `, ${first} to ${last}`}`,
    (d) => ({ ...d, queue: d.queue.map((q) => (plan.has(q.id) ? { ...q, scheduledDate: plan.get(q.id) ?? null } : q)) }),
  );
  focusSoon("undated-heading");
}

export function Planner({ channels, items, actions }: { channels: Channel[]; items: QueueItem[]; actions: ItemActions }) {
  const now = useNow();
  const today = dateKey(now);
  const [page, setPage] = useState(0);
  const start = addDays(today, page * SPAN);
  const days = Array.from({ length: SPAN }, (_, i) => addDays(start, i));

  const of = (c: Channel) => items.filter((q) => q.channelId === c.id);
  const over = new Map(channels.map((c) => [c.id, overbookedDays(c, of(c), now)]));
  const queued = channels.flatMap((c) => orderQueue(of(c)));
  const overdue = queued.filter((q) => q.scheduledDate !== null && q.scheduledDate < today);
  const undated = channels
    .map((channel) => ({ channel, list: orderQueue(of(channel)).filter((q) => q.scheduledDate === null) }))
    .filter((g) => g.list.length > 0);
  const channelOf = (q: QueueItem) => channels.find((c) => c.id === q.channelId);
  const showChannel = channels.length > 1;

  const row = (q: QueueItem) => (
    <PlannerRow key={q.id} item={q} channel={showChannel ? channelOf(q) : undefined} actions={actions} />
  );

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="undated-heading" className="min-w-0 xl:order-last">
        <h2 id="undated-heading" tabIndex={-1} className="text-xl">
          Without a date
        </h2>
        {undated.length === 0 ? (
          <p className="mt-1 text-muted">Every queued video has a date.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">
              Auto-plan fills the earliest days with room, in queue order. Dates you chose stay as they are.
            </p>
            {undated.map(({ channel, list }) => (
              <div key={channel.id} className="mt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="min-w-0 text-base">
                    <ChannelTag channel={channel} />
                  </h3>
                  <Button small onClick={() => planUndated(channel)}>
                    Auto-plan undated videos
                    <span className="sr-only"> on {channel.name}</span>
                  </Button>
                </div>
                <ul className="mt-1 divide-y divide-line">
                  {list.map((q) => (
                    <PlannerRow key={q.id} item={q} actions={actions} />
                  ))}
                </ul>
              </div>
            ))}
          </>
        )}
      </section>

      <section aria-labelledby="days-heading" className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 id="days-heading" className="mr-auto text-xl" aria-live="polite">
            {formatDay(days[0])} to {formatDay(days[SPAN - 1])}
          </h2>
          <Button small onClick={() => setPage(page - 1)}>
            Previous 14 days
          </Button>
          {page !== 0 && (
            <Button small variant="ghost" onClick={() => setPage(0)}>
              Today
            </Button>
          )}
          <Button small onClick={() => setPage(page + 1)}>
            Next 14 days
          </Button>
        </div>

        {page === 0 && overdue.length > 0 && (
          <div className="mb-6">
            <h3 className="flex items-center gap-2 text-bad">
              <Icon name="clock" /> Overdue
            </h3>
            <p className="text-sm text-muted">These count towards today until you give them a new date.</p>
            <ul className="mt-2 divide-y divide-line">{overdue.map(row)}</ul>
          </div>
        )}

        <ol className="divide-y divide-line border-y border-line">
          {days.map((day) => {
            const planned = queued.filter((q) => q.scheduledDate === day);
            const done = uploadsOn(items, day);
            const counts = channels.map((c) => ({
              channel: c,
              used:
                planned.filter((q) => q.channelId === c.id).length +
                done.filter((q) => q.channelId === c.id).length +
                (day === today ? overdue.filter((q) => q.channelId === c.id).length : 0),
              over: over.get(c.id)?.has(day) ?? false,
            }));
            const empty = counts.every((c) => c.used === 0);
            return (
              <li key={day} className={cx("grid gap-x-4 gap-y-1 sm:grid-cols-[8rem_minmax(0,1fr)]", empty ? "py-2" : "py-4")}>
                <h3 className={cx("text-base", empty && "font-normal text-muted")}>
                  {formatDay(day)}
                  {day === today && <span className="ml-2 text-sm font-semibold text-accent sm:ml-0 sm:block">Today</span>}
                </h3>
                <div className="min-w-0">
                  {empty ? (
                    <p className="text-sm text-muted">
                      Nothing planned{showChannel || !channels[0] ? "" : `, 0 of ${channels[0].dailyCap}`}
                    </p>
                  ) : (
                    <>
                      <ul className="flex flex-wrap gap-x-5 gap-y-1">
                        {counts
                          .filter((c) => c.used > 0)
                          .map((c) => (
                            <li key={c.channel.id} className="flex max-w-full flex-wrap items-center gap-2 text-sm">
                              {showChannel && <ChannelTag channel={c.channel} />}
                              <span className="tabular-nums">
                                {c.used} of {c.channel.dailyCap}
                              </span>
                              {c.over && (
                                <Badge tone="warn">
                                  <Icon name="warn" className="size-4" /> {c.used - c.channel.dailyCap} over the cap
                                </Badge>
                              )}
                            </li>
                          ))}
                      </ul>
                      <ul className="mt-1 divide-y divide-line/60">
                        {done.map((q) => (
                          <li key={q.id} className="flex items-start gap-2 py-2 text-muted">
                            <Icon name="check" className="mt-1 size-4 text-good" />
                            <span className="min-w-0 break-words">
                              <Bn>{titleOf(q)}</Bn> <span className="text-sm">({q.status})</span>
                            </span>
                          </li>
                        ))}
                        {planned.map(row)}
                      </ul>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function PlannerRow({ item, channel, actions }: { item: QueueItem; channel?: Channel; actions: ItemActions }) {
  return (
    <li className="py-3">
      <p className="break-words">
        <Bn>{titleOf(item)}</Bn>
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
        <KindBadge kind={item.kind} />
        {channel && <ChannelTag channel={channel} />}
        <div className="flex items-center gap-1">
          <ScheduleInput item={item} className="w-52" />
          <IconButton label={`Edit ${titleOf(item)}`} onClick={() => actions.edit(item)}>
            <Icon name="edit" />
          </IconButton>
        </div>
      </div>
    </li>
  );
}
