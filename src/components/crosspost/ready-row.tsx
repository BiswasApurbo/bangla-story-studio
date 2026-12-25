"use client";

import { useId, useState } from "react";
import { patchCrossPost } from "@/lib/actions";
import { POST_CHECKS, buildCaption, captionLength, parseHashtags, type CrossRow } from "@/lib/crosspost";
import type { CrossPost } from "@/lib/schema";
import { update, updateWithUndo, useData } from "@/lib/store";
import { compareKey } from "@/lib/text";
import { formatDateTime } from "@/lib/time";
import { focusSoon, titleOf } from "../queue/shared";
import { Badge, Bn, Button, ChannelTag, Checkbox, Icon, TextArea, TextField, copyText, cx } from "../ui";

export function ReadyRow({
  row, position, onExclude, onPosted,
}: {
  row: CrossRow;
  position: number;
  onExclude: () => void;
  onPosted: () => void;
}) {
  const { item, channel, record, fresh } = row;
  /** null = not chosen: only the next video to post is open. */
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? position === 1;
  const panelId = useId();
  const starId = `star-${item.id}`;
  const priority = record?.priorityFresh ?? false;
  const checked = POST_CHECKS.filter((c) => record?.checks.includes(c.key)).length;

  return (
    <li className="flex gap-3 py-4 sm:gap-4">
      <span className={cx("w-6 shrink-0 text-right text-lg tabular-nums", position === 1 ? "font-bold text-accent" : "text-muted")}>
        {position}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-2">
          <h3 className="text-lg break-words">
            <Bn>{titleOf(item)}</Bn>
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
            <ChannelTag channel={channel} />
            {channel.tiktokHandle && <span className="break-all">TikTok {channel.tiktokHandle}</span>}
            {item.liveAt && <span>Live since {formatDateTime(item.liveAt)}</span>}
            {fresh && <Badge tone="good">Fresh</Badge>}
            {priority && <Badge tone="accent">Priority</Badge>}
            <span>{checked} of {POST_CHECKS.length} checks done</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button small variant="primary" onClick={onPosted}>Mark posted</Button>
          <Button small aria-expanded={open} aria-controls={panelId} onClick={() => setChoice(!open)}>
            <Icon name={open ? "up" : "down"} className="size-4" /> Caption and checks
          </Button>
          <Button
            small
            id={starId}
            aria-pressed={priority}
            className={priority ? "text-accent" : undefined}
            onClick={() => {
              setChoice(open);
              update((d) => patchCrossPost(d, item.id, { priorityFresh: !priority }));
              focusSoon(starId);
            }}
          >
            <Icon name="star" className={cx("size-4", priority && "fill-current")} /> Priority
          </Button>
          <Button small variant="ghost" onClick={onExclude}>Exclude</Button>
        </div>
        <div id={panelId} hidden={!open}>
          {open && <PostBuilder row={row} onTouch={() => setChoice(true)} />}
        </div>
      </div>
    </li>
  );
}

function PostBuilder({ row, onTouch }: { row: CrossRow; onTouch: () => void }) {
  const { settings } = useData();
  const { item, record } = row;
  const [tagInput, setTagInput] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);
  const caption = record?.caption ?? "";
  const hashtags = record?.hashtags ?? settings.defaultHashtags;
  const checks = record?.checks ?? [];
  const full = buildCaption(caption, hashtags);
  const length = captionLength(full);
  const over = length - settings.captionLimit;
  const patch = (p: Partial<CrossPost>) => {
    onTouch();
    update((d) => patchCrossPost(d, item.id, p));
  };

  const addTags = () => {
    const seen = new Set(hashtags.map(compareKey));
    const typed = parseHashtags(tagInput);
    if (typed.length === 0) {
      setTagError("Type a word made of letters or numbers.");
      return;
    }
    const fresh = typed.filter((t) => !seen.has(compareKey(t)));
    if (fresh.length > 0) patch({ hashtags: [...hashtags, ...fresh] });
    setTagInput("");
    setTagError(fresh.length === 0 ? "That hashtag is already there." : null);
  };

  return (
    <div className="grid gap-6 pt-2 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-muted">Before you post</legend>
          {POST_CHECKS.map((c) => (
            <Checkbox
              key={c.key}
              label={c.label}
              checked={checks.includes(c.key)}
              onValue={(on) => patch({ checks: on ? [...checks, c.key] : checks.filter((k) => k !== c.key) })}
            />
          ))}
        </fieldset>
        <div>
          <TextArea label="Caption · ক্যাপশন" value={caption} onValue={(v) => patch({ caption: v })} />
          {caption === "" && item.title.trim() !== "" && (
            <Button small variant="ghost" className="mt-1" onClick={() => patch({ caption: item.title })}>
              Start with the title
            </Button>
          )}
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-muted">Hashtags</p>
          {hashtags.length > 0 ? (
            <ul className="mb-3 flex flex-wrap gap-2">
              {hashtags.map((t) => (
                <li key={t} className="max-w-full">
                  <button
                    type="button"
                    aria-label={`Remove ${t}`}
                    title={`Remove ${t}`}
                    onClick={() => patch({ hashtags: hashtags.filter((x) => x !== t) })}
                    className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-lg bg-hover px-3 text-sm hover:text-bad"
                  >
                    <Bn className="min-w-0 break-all">{t}</Bn>
                    <Icon name="close" className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-3 text-sm text-muted">No hashtags.</p>
          )}
          <form
            className="flex items-start gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addTags();
            }}
          >
            <TextField
              className="flex-1"
              label="Add hashtags"
              hint="Separate them with commas."
              error={tagError}
              value={tagInput}
              onValue={(v) => {
                setTagInput(v);
                setTagError(null);
              }}
            />
            <Button type="submit" className="mt-[1.65rem]">Add</Button>
          </form>
          <Button
            small
            variant="ghost"
            className="mt-2"
            disabled={hashtags.join() === settings.defaultHashtags.join()}
            onClick={() => {
              onTouch();
              updateWithUndo("Hashtags replaced with your defaults", (d) =>
                patchCrossPost(d, item.id, { hashtags: [...d.settings.defaultHashtags] }),
              );
            }}
          >
            Use default hashtags
          </Button>
        </div>
      </div>
      <div className="min-w-0">
        <p className="mb-1 text-sm font-medium text-muted">Preview</p>
        <div className="min-h-32 rounded-lg bg-ink p-4 break-words whitespace-pre-wrap">
          {full ? <Bn>{full}</Bn> : <span className="text-muted">The caption is empty.</span>}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p role="status" className={cx("flex items-center gap-2 text-sm", over > 0 ? "text-bad" : "text-muted")}>
            {over > 0 && <Icon name="warn" className="size-4" />}
            <span className="tabular-nums">
              {length} of {settings.captionLimit} characters{over > 0 && `, ${over} too many`}
            </span>
          </p>
          <Button small disabled={full === ""} onClick={() => copyText(full, "Caption copied")}>
            <Icon name="copy" className="size-4" /> Copy caption
          </Button>
        </div>
      </div>
    </div>
  );
}
