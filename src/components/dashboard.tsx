"use client";

import Link from "next/link";
import { setQueueStatus } from "@/lib/actions";
import { filterEntries, performers } from "@/lib/analytics";
import { downloadBackup } from "@/lib/backup-file";
import { completeness } from "@/lib/beats";
import { crossPostRows } from "@/lib/crosspost";
import { channelsToday, daysSinceBackup, queuesAtRisk, storiesByStage, type ChannelToday } from "@/lib/dashboard";
import { useNow } from "@/lib/now";
import { updateWithUndo, useData } from "@/lib/store";
import { addDays, dateKey } from "@/lib/time";
import { num } from "./analytics/charts";
import { CapBadge, CapMeter } from "./cap";
import { STAGE_LABEL } from "./stories/labels";
import { Badge, Bn, Button, ChannelTag, EmptyState, Icon, LinkButton, PageHeader, StitchMeter } from "./ui";

export function Dashboard() {
  const d = useData();
  const now = useNow();
  const rows = channelsToday(d, now);
  const risks = queuesAtRisk(rows);
  const stages = storiesByStage(d.stories);
  const ready = crossPostRows(d, now, d.settings.freshHours).filter((r) => r.state === "ready");
  const toUpload = rows.reduce((n, r) => n + r.plan.length, 0);
  const backupAge = daysSinceBackup(d.settings.lastExportAt, now);
  const ownWork = [...d.stories, ...d.queue, ...d.channels].some((x) => !x.demo);
  const today = dateKey(now);
  const best = performers(filterEntries(d.analytics, { from: addDays(today, -27), to: today }), d.queue)[0];
  const date = now.toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long" });

  if (d.channels.length === 0 && d.stories.length === 0) return <Welcome />;

  return (
    <>
      <PageHeader
        bn="আজ"
        title="Today"
        intro={
          <>
            <Bn>{date}</Bn>.{" "}
            {toUpload > 0 ? `${toUpload} ${toUpload === 1 ? "video" : "videos"} to upload` : "Nothing left to upload"}
            {ready.length > 0 && `, ${ready.length} ready for TikTok`}.
          </>
        }
        actions={
          <>
            <LinkButton href="/queue?new=1"><Icon name="plus" /> Add upload</LinkButton>
            <LinkButton href="/stories" variant="primary">Open stories</LinkButton>
          </>
        }
      />

      {ownWork && (backupAge === null || backupAge >= d.settings.backupReminderDays) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn/50 px-4 py-3">
          <p className="flex items-start gap-2">
            <Icon name="warn" className="mt-0.5 size-5 text-warn" />
            {backupAge === null ? "Your work has never been backed up. It lives only in this browser." : `Your last backup is ${backupAge} days old.`}
          </p>
          <Button small onClick={downloadBackup}>Export backup</Button>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="plan-h" className="min-w-0">
          <h2 id="plan-h" className="mb-3 text-xl">Upload plan</h2>
          {rows.length === 0 ? (
            <EmptyState title="No channels yet" action={<LinkButton href="/channels" variant="primary">Add a channel</LinkButton>}>
              Add a channel to see what to upload each day.
            </EmptyState>
          ) : (
            <ul className="space-y-4">
              {rows.map((r) => (
                <ChannelPlan key={r.channel.id} row={r} />
              ))}
            </ul>
          )}
        </section>

        <div className="min-w-0 space-y-10">
          <section aria-labelledby="risk-h">
            <h2 id="risk-h" className="mb-3 text-xl">Queues at risk</h2>
            {risks.length === 0 ? (
              <p className="flex items-center gap-2 text-muted"><Icon name="check" className="size-5 text-good" /> Every queue looks healthy.</p>
            ) : (
              <ul className="divide-y divide-line">
                {risks.map((r) => (
                  <li key={r.channel.id} className="py-2.5 first:pt-0">
                    <ChannelTag channel={r.channel} />
                    {r.reasons.map((x) => (
                      <p key={x} className="flex items-start gap-2 text-sm text-warn"><Icon name="warn" className="mt-0.5 size-4" /> {x}</p>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="tiktok-h">
            <h2 id="tiktok-h" className="mb-3 text-xl">Ready for TikTok</h2>
            {ready.length === 0 ? (
              <p className="text-muted">Nothing waiting. Videos appear here once they are live on YouTube.</p>
            ) : (
              <>
                <ol className="divide-y divide-line">
                  {ready.slice(0, 4).map((r) => (
                    <li key={r.item.id} className="flex items-start justify-between gap-3 py-2 first:pt-0">
                      <Bn className="min-w-0 break-words">{r.item.title}</Bn>
                      {r.record?.priorityFresh ? <Badge tone="accent">Priority</Badge> : r.fresh && <Badge tone="info">Fresh</Badge>}
                    </li>
                  ))}
                </ol>
                <LinkButton href="/crosspost" small className="mt-2">Open cross-post list</LinkButton>
              </>
            )}
          </section>

          {best && best.views > 0 && (
            <section aria-labelledby="best-h">
              <h2 id="best-h" className="mb-2 text-xl">Best in 28 days</h2>
              <Bn className="font-medium break-words">{best.item.title}</Bn>
              <p className="text-sm text-muted">{num(best.views)} views, from the numbers you logged.</p>
            </section>
          )}
        </div>
      </div>

      <section aria-labelledby="stage-h" className="mt-12">
        <h2 id="stage-h" className="mb-3 text-xl">Stories in progress</h2>
        {d.stories.length === 0 ? (
          <EmptyState title="No stories yet" action={<LinkButton href="/stories" variant="primary">Start a story</LinkButton>}>
            Pick a template and write the first act.
          </EmptyState>
        ) : (
          <ul className="grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {stages
              .filter((s) => s.stories.length > 0)
              .map(({ stage, stories }) => (
                <li key={stage} className="min-w-0">
                  <h3 className="mb-2 flex items-center justify-between gap-2 border-b border-line pb-1.5 text-base">
                    {STAGE_LABEL[stage]} <span className="text-muted tabular-nums">{stories.length}</span>
                  </h3>
                  <ul className="space-y-1">
                    {stories.slice(0, 5).map((s) => {
                      const c = completeness(s, d.settings, d.symbols);
                      return (
                        <li key={s.id}>
                          <Link href={`/stories/${s.id}`} className="block rounded-lg px-2 py-2 hover:bg-hover">
                            <Bn className="font-medium break-words">{s.title || "Untitled"}</Bn>
                            <span className="mt-1 flex items-center gap-3 text-sm text-muted">
                              <StitchMeter label={`${s.title} beat sheet`} value={c.percent} max={100} className="max-w-32" />
                              <span className="tabular-nums">{c.percent}%</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  {stories.length > 5 && <p className="px-2 text-sm text-muted">and {stories.length - 5} more</p>}
                </li>
              ))}
          </ul>
        )}
      </section>
    </>
  );
}

function ChannelPlan({ row: { channel, status, plan } }: { row: ChannelToday }) {
  const open = status.state === "open";
  return (
    <li className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 text-base"><ChannelTag channel={channel} /></h3>
        <CapBadge status={status} />
      </div>
      <CapMeter status={status} />
      {plan.length === 0 ? (
        <p className="mt-3 text-muted">
          {status.state === "capped" && status.cap > 0
            ? "Done for today."
            : status.state === "limited"
              ? "Paused until the platform limit ends."
              : "Nothing due today."}
        </p>
      ) : (
        <ol className="mt-3 divide-y divide-line">
          {plan.map((q, i) => (
            <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
              <span className="w-5 text-muted tabular-nums">{i + 1}</span>
              <div className="min-w-0 flex-1 basis-28">
                <Link href={`/queue#${q.id}`} className="break-words hover:underline"><Bn>{q.title || "Untitled"}</Bn></Link>
                <p className="text-sm text-muted">
                  {q.kind === "main" ? "Main video" : "Short"}
                  {q.madeForKids && ", made for kids"}
                </p>
              </div>
              {open ? (
                <Button
                  small
                  aria-label={`Mark ${q.title} as uploaded`}
                  onClick={() => updateWithUndo("Marked as uploaded", (x) => setQueueStatus(x, q.id, "uploaded"))}
                >
                  <Icon name="check" className="size-4" /> Mark uploaded
                </Button>
              ) : (
                <LinkButton small variant="ghost" href={`/queue#${q.id}`}>View</LinkButton>
              )}
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

function Welcome() {
  const steps = [
    { href: "/channels", title: "Add your channels", text: "Set the upload cap and whether it is made for kids." },
    { href: "/stories", title: "Start a story", text: "Pick a template and fill in the beat sheet." },
    { href: "/queue", title: "Fill the queue", text: "Add finished videos. This page then tells you what to upload each day." },
  ];
  return (
    <>
      <PageHeader bn="স্বাগতম" title="Welcome" intro="From idea to upload queue, for every Bangla story channel you run." />
      <ol className="max-w-2xl divide-y divide-line">
        {steps.map((s, i) => (
          <li key={s.href}>
            <Link href={s.href} className="flex gap-4 rounded-lg px-2 py-4 hover:bg-hover">
              <span className="font-display text-2xl font-bold text-accent">{i + 1}</span>
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="text-muted">{s.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-muted">
        Moving from another device? <Link href="/settings" className="text-accent underline">Import a backup</Link>. Want an example? Add the demo content in Settings.
      </p>
    </>
  );
}
