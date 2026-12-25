"use client";

import Link from "next/link";
import { useState } from "react";
import { patchCrossPost, setQueueStatus } from "@/lib/actions";
import { POST_CHECKS, buildCaption, captionLength, crossPostRows, type CrossRow } from "@/lib/crosspost";
import { useNow } from "@/lib/now";
import { updateWithUndo, useData } from "@/lib/store";
import { formatDateTime } from "@/lib/time";
import { focusSoon, titleOf } from "../queue/shared";
import { Badge, Bn, Button, ChannelTag, ConfirmDialog, Dialog, EmptyState, LinkButton, PageHeader, TextField } from "../ui";
import { ReadyRow } from "./ready-row";

const PAGE = 20;

export function CrossPostPage() {
  const d = useData();
  const now = useNow();
  const [excluding, setExcluding] = useState<CrossRow | null>(null);
  const [posting, setPosting] = useState<CrossRow | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const rows = crossPostRows(d, now, d.settings.freshHours);
  const by = (state: CrossRow["state"]) => rows.filter((r) => r.state === state);
  const ready = by("ready");
  const waiting = by("waiting");
  const excluded = by("excluded");
  const posted = by("posted").sort((a, b) => postedTime(b) - postedTime(a));
  const off = d.channels.filter((c) => !c.crossPost);

  const markPosted = (r: CrossRow) => {
    updateWithUndo("Marked as posted on TikTok", (x) =>
      patchCrossPost(x, r.item.id, { status: "posted", postedAt: new Date().toISOString() }),
    );
    focusSoon("ready-heading");
  };
  const askPosted = (r: CrossRow) => (problems(r, d.settings).length > 0 ? setPosting(r) : markPosted(r));

  return (
    <>
      <PageHeader
        bn="ক্রস-পোস্ট"
        title="Cross-post"
        intro="YouTube live first, then TikTok. A video becomes ready here only once it is public on YouTube. Toddler content and repeated titles are left out."
      />

      {off.length > 0 && (
        <p className="mb-6 text-sm text-muted">
          Cross-posting is off for {off.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Bn>{c.name || "Unnamed channel"}</Bn></span>)}.{" "}
          <Link href="/channels" className="text-text underline underline-offset-4">Change it in channels</Link>
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState title="Nothing to cross-post yet" action={<LinkButton variant="primary" href="/queue">Go to the upload queue</LinkButton>}>
          Videos from channels with cross-posting on appear here as soon as they are in the upload queue.
        </EmptyState>
      ) : (
        <div className="space-y-12">
          <Group id="ready" title="Ready for TikTok" count={ready.length} empty="Nothing is ready. Mark a video live on YouTube and it moves here.">
            <ol className="divide-y divide-line border-y border-line">
              {ready.map((r, i) => (
                <ReadyRow key={r.item.id} row={r} position={i + 1} onExclude={() => setExcluding(r)} onPosted={() => askPosted(r)} />
              ))}
            </ol>
          </Group>

          <Group id="waiting" title="Waiting for YouTube" count={waiting.length} empty="Nothing is waiting.">
            <ul className="divide-y divide-line border-y border-line">
              {waiting.map((r) => (
                <Row key={r.item.id} row={r} detail={r.reason}>
                  {r.item.status === "uploaded" && (
                    <Button
                      small
                      variant="primary"
                      onClick={() => {
                        updateWithUndo("Live on YouTube. Ready for TikTok.", (x) => setQueueStatus(x, r.item.id, "live"));
                        focusSoon("ready-heading");
                      }}
                    >
                      Now live
                    </Button>
                  )}
                  <Button small variant="ghost" onClick={() => setExcluding(r)}>Exclude</Button>
                </Row>
              ))}
            </ul>
          </Group>

          <Group id="excluded" title="Excluded" count={excluded.length} empty="Nothing is excluded.">
            <ul className="divide-y divide-line border-y border-line">
              {excluded.map((r) => (
                <ExcludedRow key={r.item.id} row={r} />
              ))}
            </ul>
          </Group>

          <Group id="posted" title="Posted" count={posted.length} empty="Nothing posted yet.">
            <ul className="divide-y divide-line border-y border-line">
              {posted.slice(0, limit).map((r) => (
                <Row
                  key={r.item.id}
                  row={r}
                  detail={r.record?.postedAt ? `Posted ${formatDateTime(r.record.postedAt)}` : "Posting time not recorded"}
                >
                  <Button
                    small
                    onClick={() => {
                      updateWithUndo("Moved back to the TikTok queue", (x) =>
                        patchCrossPost(x, r.item.id, { status: "pending", postedAt: null }),
                      );
                      focusSoon("posted-heading");
                    }}
                  >
                    Not posted
                  </Button>
                </Row>
              ))}
            </ul>
            {posted.length > limit && (
              <Button className="mt-4" onClick={() => setLimit(limit + PAGE)}>Show more ({posted.length - limit} left)</Button>
            )}
          </Group>
        </div>
      )}

      <Dialog open={excluding !== null} onClose={() => setExcluding(null)} title="Exclude from TikTok">
        {excluding && <ExcludeForm row={excluding} onClose={() => setExcluding(null)} />}
      </Dialog>

      <ConfirmDialog
        open={posting !== null}
        onClose={() => setPosting(null)}
        title="Some checks are not done"
        confirmLabel="Mark posted anyway"
        variant="primary"
        onConfirm={() => posting && markPosted(posting)}
      >
        <ul className="list-disc space-y-1 pl-5">
          {posting && problems(posting, d.settings).map((p) => <li key={p}>{p}</li>)}
        </ul>
      </ConfirmDialog>
    </>
  );
}

const postedTime = (r: CrossRow) => (r.record?.postedAt ? Date.parse(r.record.postedAt) : 0);

function problems(r: CrossRow, settings: { captionLimit: number; defaultHashtags: string[] }): string[] {
  const list: string[] = POST_CHECKS.filter((c) => !r.record?.checks.includes(c.key)).map((c) => c.label);
  const length = captionLength(buildCaption(r.record?.caption ?? "", r.record?.hashtags ?? settings.defaultHashtags));
  if (length > settings.captionLimit) list.push(`Caption is ${length - settings.captionLimit} characters over the limit`);
  return list;
}

function Group({ id, title, count, empty, children }: { id: string; title: string; count: number; empty: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} tabIndex={-1} className="mb-3 text-xl">
        {title} <span className="text-base font-normal text-muted tabular-nums">{count}</span>
      </h2>
      {count === 0 ? <p className="text-muted">{empty}</p> : children}
    </section>
  );
}

function Row({ row, detail, children }: { row: CrossRow; detail: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
      <div className="min-w-0 flex-[1_1_16rem]">
        <h3 className="text-base break-words">
          <Bn>{titleOf(row.item)}</Bn>
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <ChannelTag channel={row.channel} />
          <span className="min-w-0 break-words">{detail}</span>
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </li>
  );
}

function ExcludedRow({ row }: { row: CrossRow }) {
  const { item, record } = row;
  const patch = (message: string, override: "include" | "auto") => {
    updateWithUndo(message, (x) => patchCrossPost(x, item.id, { override, ...(override === "auto" && { excludeReason: "" }) }));
    focusSoon("excluded-heading");
  };
  if (item.contentTag === "toddler") {
    return (
      <Row
        row={row}
        detail={
          <>
            <Badge>Toddler content</Badge>{" "}
            Videos for toddlers stay on YouTube and cannot be included. If the tag is wrong,{" "}
            <Link href={`/queue#${item.id}`} className="text-text underline underline-offset-4">change it in the upload queue</Link>.
          </>
        }
      />
    );
  }
  if (record?.override === "exclude") {
    return (
      <Row row={row} detail={<><Badge>Excluded by you</Badge> {record.excludeReason}</>}>
        <Button small onClick={() => patch("Included again", "auto")}>Include again</Button>
      </Row>
    );
  }
  return (
    <Row row={row} detail={<><Badge tone="warn">{row.reason}</Badge> Another video with this title already goes to TikTok.</>}>
      <Button small onClick={() => patch("Included despite the repeated title", "include")}>Include anyway</Button>
    </Row>
  );
}

function ExcludeForm({ row, onClose }: { row: CrossRow; onClose: () => void }) {
  const [reason, setReason] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        updateWithUndo("Excluded from TikTok", (x) =>
          patchCrossPost(x, row.item.id, { override: "exclude", excludeReason: reason }),
        );
        onClose();
        focusSoon(`${row.state}-heading`);
      }}
    >
      <p className="mb-4 break-words"><Bn>{titleOf(row.item)}</Bn></p>
      <TextField label="Reason" hint="Optional. It helps you remember later." value={reason} onValue={setReason} autoFocus />
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary">Exclude</Button>
      </div>
    </form>
  );
}
