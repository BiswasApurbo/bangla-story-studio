"use client";

import { useState } from "react";
import {
  MIN_TO_COMPARE, STANDOUT_AT, dailySeries, filterEntries, performers, totals, upsertEntry,
} from "@/lib/analytics";
import { newId } from "@/lib/ids";
import { useNow } from "@/lib/now";
import type { AnalyticsEntry, Platform, QueueItem } from "@/lib/schema";
import { update, updateWithUndo, useData } from "@/lib/store";
import { addDays, dateKey, diffDays, formatDay } from "@/lib/time";
import { toLatinDigits } from "@/lib/text";
import { toast } from "@/lib/toast";
import {
  Badge, Bn, Button, ChannelTag, Dialog, EmptyState, Field, Icon, IconButton, LinkButton, NumberField, PageHeader,
  Segmented, SelectField, TextField, cx, inputClass,
} from "../ui";
import { DailyChart, RankBars, num } from "./charts";

const PLATFORM_LABEL: Record<Platform, string> = { youtube: "YouTube", tiktok: "TikTok" };
type Range = "7" | "28" | "90" | "all";

export function Analytics() {
  const d = useData();
  const now = useNow();
  const today = dateKey(now);
  const [channelId, setChannelId] = useState("all");
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [range, setRange] = useState<Range>("28");
  const [editing, setEditing] = useState<AnalyticsEntry | null>(null);

  const items = d.queue.filter((q) => channelId === "all" || q.channelId === channelId);
  const scope = { platform, itemIds: new Set(items.map((i) => i.id)) };
  const inScope = filterEntries(d.analytics, scope);
  const first = inScope.reduce((min, e) => (e.date < min ? e.date : min), today);
  const last = inScope.reduce((max, e) => (e.date > max ? e.date : max), today);
  const from = range === "all" ? first : addDays(today, 1 - Number(range));
  const to = range === "all" ? last : today;
  const shown = filterEntries(inScope, { from, to });
  const sum = totals(shown);
  const ranked = performers(shown, items);
  const best = ranked[0];
  const standouts = ranked.filter((p) => p.standout);
  const canLog = d.queue.some((q) => q.status !== "queued");

  return (
    <>
      <PageHeader
        bn="হিসাব"
        title="Analytics"
        intro="Manual data. Every number here was typed in by you; nothing is fetched or estimated."
      />

      {!canLog ? (
        <EmptyState title="Nothing to log yet" action={<LinkButton href="/queue" variant="primary">Open the upload queue</LinkButton>}>
          Mark a video as uploaded in the queue, then log its views and subscribers here.
        </EmptyState>
      ) : (
        <>
          <LogForm today={today} />

          <section aria-labelledby="results-h" className="mt-12">
            <h2 id="results-h" className="mb-3 text-2xl">Results</h2>
            <div className="mb-6 flex flex-wrap items-end gap-3">
              <SelectField
                className="w-full sm:w-56"
                label="Channel"
                value={channelId}
                onValue={setChannelId}
                options={[{ value: "all", label: "All channels" }, ...d.channels.map((c) => ({ value: c.id, label: c.name || "Unnamed" }))]}
              />
              <Segmented
                label="Platform"
                value={platform}
                onValue={setPlatform}
                options={[{ value: "all", label: "Both" }, { value: "youtube", label: "YouTube" }, { value: "tiktok", label: "TikTok" }]}
              />
              <Segmented
                label="Period"
                value={range}
                onValue={setRange}
                options={[{ value: "7", label: "7 days" }, { value: "28", label: "28 days" }, { value: "90", label: "90 days" }, { value: "all", label: "All" }]}
              />
            </div>

            {shown.length === 0 ? (
              <EmptyState title={inScope.length ? "No entries in this period" : "No numbers logged yet"}>
                {inScope.length ? "Choose a longer period to see older entries." : "Fill in the form above. Charts start with your first entry."}
              </EmptyState>
            ) : (
              <div className="space-y-10">
                <dl className="flex flex-wrap gap-x-12 gap-y-4">
                  <Figure label="Views gained">{num(sum.views)}</Figure>
                  <Figure label="Subscribers gained">{num(sum.subs)}</Figure>
                  <Figure label="Entries">{num(shown.length)}</Figure>
                  {best && best.views > 0 && (
                    <div className="min-w-0 basis-64 grow">
                      <dt className="text-sm text-muted">Best performer</dt>
                      <dd>
                        <Bn className="text-lg font-semibold break-words">{best.item.title}</Bn>
                        <span className="block text-sm text-muted">{num(best.views)} views over {best.loggedDays} logged {best.loggedDays === 1 ? "day" : "days"}</span>
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="grid gap-8 xl:grid-cols-2">
                  <DailyChart title="Views gained per day" unit="views" points={dailySeries(shown, "views", from, to)} />
                  <DailyChart title="Subscribers gained per day" unit="subscribers" points={dailySeries(shown, "subs", from, to)} />
                </div>
                <p className="-mt-6 text-sm text-muted">Gaps are days with no entry. They are not counted as zero.</p>

                <section aria-labelledby="rank-h">
                  <h3 id="rank-h" className="text-xl">Videos by views</h3>
                  <p className="mb-4 text-sm text-muted">
                    {ranked.length < MIN_TO_COMPARE
                      ? `Log at least ${MIN_TO_COMPARE} videos to spot standouts.`
                      : standouts.length
                        ? `A standout earns at least ${STANDOUT_AT} times the median views per logged day.`
                        : "No standout in this period. Results are close together."}
                  </p>
                  <RankBars
                    rows={ranked.slice(0, 10).map((p) => ({
                      id: p.item.id,
                      name: p.item.title,
                      value: p.views,
                      note: (
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <ChannelTag channel={d.channels.find((c) => c.id === p.item.channelId)} />
                          <span>{num(Math.round(p.viewsPerDay))} per logged day</span>
                          <span>{p.subs >= 0 ? "+" : ""}{num(p.subs)} subscribers</span>
                          {p.standout && p.versusMedian !== null && (
                            <Badge tone="good"><Icon name="star" className="size-3.5" /> Standout, {p.versusMedian.toFixed(1)}× median</Badge>
                          )}
                        </span>
                      ),
                    }))}
                  />
                </section>

                <EntryTable entries={shown} items={d.queue} onEdit={setEditing} />
              </div>
            )}
          </section>
        </>
      )}

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title="Edit entry">
        {editing && <EditEntry key={editing.id} entry={editing} today={today} onClose={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-display text-3xl font-bold tabular-nums">{children}</dd>
    </div>
  );
}

/** "" means not logged; null means unreadable. */
function readCount(v: string, allowNegative: boolean): number | "" | null {
  const s = toLatinDigits(v).replace(/[,\s]/g, "");
  if (s === "") return "";
  return (allowNegative ? /^[+-]?\d{1,9}$/ : /^\+?\d{1,9}$/).test(s) ? Number(s) : null;
}

/** All uploaded videos on one sheet, so a day's numbers take one pass. */
function LogForm({ today }: { today: string }) {
  const d = useData();
  const [date, setDate] = useState(today);
  const [platform, setPlatform] = useState<Platform>("youtube");
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useState<Record<string, { views?: string; subs?: string }>>({});

  const posted = new Set(d.crossPosts.filter((c) => c.status === "posted").map((c) => c.queueItemId));
  const videos = d.queue
    .filter((q) => (platform === "youtube" ? q.status !== "queued" : posted.has(q.id)))
    .filter((q) => q.title.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => Date.parse(b.uploadedAt ?? b.createdAt) - Date.parse(a.uploadedAt ?? a.createdAt));
  const existing = (q: QueueItem) =>
    d.analytics.find((e) => e.queueItemId === q.id && e.platform === platform && e.date === date);
  const key = (id: string) => `${platform}|${date}|${id}`;
  const cell = (q: QueueItem, f: "views" | "subs") => draft[key(q.id)]?.[f] ?? (existing(q) ? String(existing(q)?.[f]) : "");

  const dirty = d.queue.filter((q) => draft[key(q.id)]);
  const read = dirty.map((q) => ({ q, views: readCount(cell(q, "views"), false), subs: readCount(cell(q, "subs"), true) }));
  const invalid = read.some((r) => r.views === null || r.subs === null);
  const ready = read.filter((r) => r.views !== "" || r.subs !== "");
  const dateBad = !/^\d{4}-\d\d-\d\d$/.test(date) || date > today;

  const save = () => {
    if (invalid || dateBad || ready.length === 0) return;
    update((x) => {
      let analytics = x.analytics;
      for (const r of ready) {
        const old = analytics.find((e) => e.queueItemId === r.q.id && e.platform === platform && e.date === date);
        analytics = upsertEntry(analytics, {
          id: old?.id ?? newId("log"), queueItemId: r.q.id, platform, date, views: r.views || 0, subs: r.subs || 0, note: old?.note ?? "",
        });
      }
      return { ...x, analytics };
    });
    setDraft((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !ready.some((r) => key(r.q.id) === k))));
    toast(`${ready.length} ${ready.length === 1 ? "entry" : "entries"} saved for ${formatDay(date)}`);
  };

  return (
    <section aria-labelledby="log-h" className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h2 id="log-h" className="text-xl">Log a day</h2>
      <p className="mb-4 text-sm text-muted">Type what each video gained on that day. Leave a box empty to skip it. Saving again replaces that day.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <TextField className="w-44" type="date" label="Day" max={today} value={date} onValue={setDate} error={dateBad ? "Choose today or earlier." : null} />
          <Segmented label="Platform" value={platform} onValue={setPlatform} options={[{ value: "youtube", label: "YouTube" }, { value: "tiktok", label: "TikTok" }]} />
          <TextField className="min-w-40 flex-1" type="search" label="Find a video" value={filter} onValue={setFilter} />
        </div>
        {videos.length === 0 ? (
          <p className="rounded-lg border border-dashed border-control/60 px-4 py-6 text-center text-muted">
            {filter ? "No video matches that search." : platform === "tiktok" ? "Mark a video as posted on the Cross-post page to log TikTok numbers." : "No uploaded videos yet."}
          </p>
        ) : (
          <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto pr-1">
            {videos.map((q) => (
              <li key={q.id} className="grid grid-cols-2 items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <Bn className="break-words">{q.title}</Bn>
                  <ChannelTagLine item={q} />
                </div>
                {(["views", "subs"] as const).map((f) => {
                  const bad = readCount(cell(q, f), f === "subs") === null;
                  return (
                    <input
                      key={f}
                      inputMode={f === "views" ? "numeric" : "text"}
                      aria-label={`${f === "views" ? "Views" : "Subscribers"} for ${q.title}`}
                      aria-invalid={bad || undefined}
                      placeholder={f === "views" ? "Views" : "Subs"}
                      value={cell(q, f)}
                      onChange={(e) => setDraft((x) => ({ ...x, [key(q.id)]: { ...x[key(q.id)], [f]: e.target.value } }))}
                      className={cx(inputClass, "text-right tabular-nums")}
                    />
                  );
                })}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={invalid || dateBad || ready.length === 0}>Save numbers</Button>
          <span role="status" className={cx("text-sm", invalid ? "text-bad" : "text-muted")}>
            {invalid ? "Use whole numbers only." : ready.length > 0 ? `${ready.length} not saved yet` : ""}
          </span>
        </div>
      </form>
    </section>
  );
}

function ChannelTagLine({ item }: { item: QueueItem }) {
  const d = useData();
  return <div><ChannelTag channel={d.channels.find((c) => c.id === item.channelId)} /></div>;
}

function EntryTable({ entries, items, onEdit }: { entries: AnalyticsEntry[]; items: QueueItem[]; onEdit: (e: AnalyticsEntry) => void }) {
  const [all, setAll] = useState(false);
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.views - a.views);
  const rows = all ? sorted : sorted.slice(0, 20);
  const title = (e: AnalyticsEntry) => items.find((i) => i.id === e.queueItemId)?.title ?? "Deleted video";
  return (
    <section aria-labelledby="entries-h">
      <h3 id="entries-h" className="mb-3 text-xl">Your entries</h3>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="entries-h">
        <table className="w-full min-w-[36rem] text-left">
          <thead className="text-sm text-muted">
            <tr className="border-b border-line">
              <th className="py-2 pr-4 font-medium">Day</th>
              <th className="py-2 pr-4 font-medium">Video</th>
              <th className="py-2 pr-4 font-medium">Platform</th>
              <th className="py-2 pr-4 text-right font-medium">Views</th>
              <th className="py-2 pr-4 text-right font-medium">Subs</th>
              <th className="py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className="border-b border-line">
                <td className="py-1.5 pr-4 whitespace-nowrap">{formatDay(e.date)}</td>
                <td className="py-1.5 pr-4"><Bn>{title(e)}</Bn>{e.note && <span className="block text-sm text-muted">{e.note}</span>}</td>
                <td className="py-1.5 pr-4">{PLATFORM_LABEL[e.platform]}</td>
                <td className="py-1.5 pr-4 text-right tabular-nums">{num(e.views)}</td>
                <td className="py-1.5 pr-4 text-right tabular-nums">{num(e.subs)}</td>
                <td className="py-1.5 text-right whitespace-nowrap">
                  <IconButton label={`Edit ${formatDay(e.date)} entry for ${title(e)}`} onClick={() => onEdit(e)}><Icon name="edit" /></IconButton>
                  <IconButton
                    label={`Delete ${formatDay(e.date)} entry for ${title(e)}`}
                    onClick={() => updateWithUndo("Entry deleted", (x) => ({ ...x, analytics: x.analytics.filter((a) => a.id !== e.id) }))}
                  >
                    <Icon name="trash" />
                  </IconButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length > 20 && (
        <Button small className="mt-3" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${sorted.length}`}</Button>
      )}
    </section>
  );
}

function EditEntry({ entry, today, onClose }: { entry: AnalyticsEntry; today: string; onClose: () => void }) {
  const d = useData();
  const [e, setE] = useState(entry);
  const bad = !/^\d{4}-\d\d-\d\d$/.test(e.date) || diffDays(e.date, today) < 0;
  const clash = d.analytics.some((a) => a.id !== e.id && a.queueItemId === e.queueItemId && a.platform === e.platform && a.date === e.date);
  return (
    <form
      className="space-y-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (bad) return;
        update((x) => ({ ...x, analytics: upsertEntry(x.analytics, e) }));
        toast("Entry saved");
        onClose();
      }}
    >
      <p><Bn className="font-medium">{d.queue.find((q) => q.id === e.queueItemId)?.title}</Bn></p>
      <TextField type="date" label="Day" max={today} value={e.date} onValue={(date) => setE({ ...e, date })} error={bad ? "Choose today or earlier." : null} hint={clash ? "An entry for this day exists. Saving replaces it." : undefined} />
      <Field label="Platform">
        {(a) => (
          <select {...a} className={inputClass} value={e.platform} onChange={(ev) => setE({ ...e, platform: ev.target.value as Platform })}>
            <option value="youtube">YouTube</option>
            <option value="tiktok">TikTok</option>
          </select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Views" max={1_000_000_000} value={e.views} onValue={(views) => setE({ ...e, views })} />
        <NumberField label="Subscribers" min={-10_000_000} max={10_000_000} value={e.subs} onValue={(subs) => setE({ ...e, subs })} />
      </div>
      <TextField label="Note" value={e.note} onValue={(note) => setE({ ...e, note })} />
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary">Save entry</Button>
      </div>
    </form>
  );
}
