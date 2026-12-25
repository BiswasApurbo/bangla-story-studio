"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { patchItem } from "@/lib/actions";
import { findDuplicates, type DuplicateHit } from "@/lib/duplicates";
import type { Channel, ContentTag, QueueItem, VideoKind } from "@/lib/schema";
import { update } from "@/lib/store";
import { compareKey } from "@/lib/text";
import { Badge, Bn, Checkbox, Icon, IconButton, inputClass, cx } from "../ui";

export const KIND_LABEL: Record<VideoKind, string> = { main: "Main video", short: "Short" };
export const TAG_LABEL: Record<ContentTag, string> = { general: "General", kids: "Kids", toddler: "Toddler" };
export const STATUS_LABEL: Record<QueueItem["status"], string> = {
  queued: "in the queue",
  uploaded: "uploaded",
  live: "live",
};

export const kindOptions = (["main", "short"] as const).map((value) => ({ value, label: KIND_LABEL[value] }));
export const tagOptions = (["general", "kids", "toddler"] as const).map((value) => ({ value, label: TAG_LABEL[value] }));

export interface ItemActions {
  edit: (item: QueueItem) => void;
  setStatus: (item: QueueItem, status: QueueItem["status"]) => void;
  remove: (item: QueueItem) => void;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function titleOf(item: { title: string }): string {
  return item.title.trim() === "" ? "Untitled video" : item.title;
}

/** Puts focus back somewhere sensible after the focused row moved or left the list. */
export function focusSoon(id: string) {
  setTimeout(() => document.getElementById(id)?.focus({ preventScroll: true }), 60);
}

function subscribeHash(listener: () => void) {
  // Next changes the address with pushState, which fires no hashchange, and does so
  // inside an insertion effect, where React allows no updates: hence the delay.
  const later = () => setTimeout(listener, 0);
  const navigation = (window as { navigation?: EventTarget }).navigation;
  window.addEventListener("hashchange", later);
  window.addEventListener("popstate", later);
  navigation?.addEventListener("currententrychange", later);
  return () => {
    window.removeEventListener("hashchange", later);
    window.removeEventListener("popstate", later);
    navigation?.removeEventListener("currententrychange", later);
  };
}

export function useHash(): string {
  return useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
}

function letterCounts(title: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of compareKey(title)) counts.set(c, (counts.get(c) ?? 0) + 1);
  return counts;
}

function shareLetters(a: Map<string, number>, b: Map<string, number>): boolean {
  let total = 0;
  let shared = 0;
  for (const n of a.values()) total += n;
  for (const [c, n] of b) {
    total += n;
    shared += Math.min(n, a.get(c) ?? 0);
  }
  return total > 0 && (2 * shared) / total >= 0.6;
}

/**
 * Duplicate hits for every queued item. Comparing all pairs in full takes seconds
 * on a long queue, so titles with clearly different letters are skipped first.
 */
export function useDuplicates(items: QueueItem[]): Map<string, DuplicateHit[]> {
  return useMemo(() => {
    const counted = items.map((item) => ({ item, letters: letterCounts(item.title) }));
    const out = new Map<string, DuplicateHit[]>();
    for (const { item, letters } of counted) {
      if (item.status !== "queued") continue;
      const close = counted.filter((o) => shareLetters(letters, o.letters)).map((o) => o.item);
      const hits = findDuplicates(item.title, close, { excludeId: item.id, channelId: item.channelId });
      if (hits.length > 0) out.set(item.id, hits);
    }
    return out;
  }, [items]);
}

export function DuplicateNotes({
  hits, channels, linked = true,
}: {
  hits: DuplicateHit[];
  channels: Channel[];
  /** Off inside dialogs, where following a link would lose the form. */
  linked?: boolean;
}) {
  if (hits.length === 0) return null;
  const shown = hits.slice(0, 3);
  return (
    <ul className="space-y-1 text-sm text-warn">
      {shown.map(({ item, level, sameChannel }) => (
        <li key={item.id} className="flex items-start gap-2">
          <Icon name="warn" className="mt-1 size-4" />
          <span className="min-w-0 break-words">
            {level === "exact" ? "Same title as " : "Similar title to "}
            {linked ? (
              <a href={`#${item.id}`} className="underline underline-offset-4">
                <Bn>{titleOf(item)}</Bn>
              </a>
            ) : (
              <Bn className="font-semibold">{titleOf(item)}</Bn>
            )}{" "}
            {sameChannel ? (
              "on the same channel"
            ) : (
              <>
                on another channel, <Bn>{channels.find((c) => c.id === item.channelId)?.name || "unnamed"}</Bn>
              </>
            )}{" "}
            ({STATUS_LABEL[item.status]})
          </span>
        </li>
      ))}
      {hits.length > shown.length && <li className="pl-6">and {hits.length - shown.length} more</li>}
    </ul>
  );
}

export function KindBadge({ kind }: { kind: VideoKind }) {
  return <Badge tone={kind === "main" ? "accent" : "neutral"}>{KIND_LABEL[kind]}</Badge>;
}

export function TagBadge({ tag }: { tag: ContentTag }) {
  return <Badge>{tag === "general" ? "General content" : `${TAG_LABEL[tag]} content`}</Badge>;
}

export function KidsToggle({ item }: { item: QueueItem }) {
  return (
    <Checkbox
      label={
        <>
          Made for kids<span className="sr-only">: {titleOf(item)}</span>
        </>
      }
      checked={item.madeForKids}
      onValue={(madeForKids) => update((d) => patchItem(d, "queue", item.id, { madeForKids }))}
    />
  );
}

/**
 * Scheduled date. A date picked from the calendar is saved at once; a typed one
 * only on Enter or on leaving the box, because half-typed dates are also valid
 * dates and would send the row jumping between days.
 */
export function ScheduleInput({ item, className }: { item: QueueItem; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const typing = useRef(false);
  const commit = (value: string) => {
    setDraft(null);
    const scheduledDate = value === "" ? null : value;
    if (scheduledDate === item.scheduledDate || (scheduledDate && !/^20\d\d-/.test(scheduledDate))) return;
    update((d) => patchItem(d, "queue", item.id, { scheduledDate }));
  };
  return (
    <div className={cx("flex items-center gap-1", className)}>
      <input
        type="date"
        aria-label={`Scheduled date for ${titleOf(item)}`}
        min="2000-01-01"
        max="2099-12-31"
        value={draft ?? item.scheduledDate ?? ""}
        onPointerDown={() => {
          typing.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(e.currentTarget.value);
          } else if (e.key === "Escape") {
            setDraft(null);
          } else if (e.key !== "Tab") {
            typing.current = true;
          }
        }}
        onChange={(e) => {
          if (typing.current) setDraft(e.target.value);
          else commit(e.target.value);
        }}
        onBlur={(e) => {
          typing.current = false;
          if (draft !== null) commit(e.target.value);
        }}
        className={cx(inputClass, "min-w-0 flex-1 text-sm")}
      />
      {item.scheduledDate !== null && (
        <IconButton label={`Clear date for ${titleOf(item)}`} onClick={() => commit("")}>
          <Icon name="close" className="size-4" />
        </IconButton>
      )}
    </div>
  );
}
