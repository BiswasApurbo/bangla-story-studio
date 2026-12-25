import {
  COLLECTIONS,
  type AppData,
  type Channel,
  type CollectionKey,
  type CrossPost,
  type QueueItem,
  type Story,
} from "./schema";
import { blankCrossPost } from "./crosspost";

/** Pure state changes. Each returns new data and never edits its input. */

type Item<K extends CollectionKey> = AppData[K][number];

export function addItem<K extends CollectionKey>(d: AppData, key: K, item: Item<K>): AppData {
  return { ...d, [key]: [...d[key], item] };
}

/** Editing one of these makes it the user's own, so "Remove demo content" will not delete their work. */
const ADOPTED: ReadonlySet<CollectionKey> = new Set(["stories", "characters", "locations", "symbols", "thumbnails"]);

export function patchItem<K extends CollectionKey>(
  d: AppData,
  key: K,
  id: string,
  patch: Partial<Item<K>> | ((item: Item<K>) => Item<K>),
): AppData {
  return {
    ...d,
    [key]: (d[key] as Item<K>[]).map((x) => {
      if (x.id !== id) return x;
      const next = typeof patch === "function" ? patch(x) : { ...x, ...patch };
      return ADOPTED.has(key) && "demo" in next && next.demo ? { ...next, demo: false } : next;
    }),
  };
}

export function patchStory(
  d: AppData,
  id: string,
  patch: Partial<Story> | ((s: Story) => Story),
  now = new Date(),
): AppData {
  return patchItem(d, "stories", id, (s) => ({
    ...(typeof patch === "function" ? patch(s) : { ...s, ...patch }),
    updatedAt: now.toISOString(),
  }));
}

function without<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((x) => x.id !== id);
}

/** Uploads, their cross-posts and their logged numbers go together. */
export function deleteQueueItems(d: AppData, ids: Set<string>): AppData {
  return {
    ...d,
    queue: d.queue.filter((q) => !ids.has(q.id)),
    crossPosts: d.crossPosts.filter((c) => !ids.has(c.queueItemId)),
    analytics: d.analytics.filter((a) => !ids.has(a.queueItemId)),
  };
}

/** Removes the channel and its uploads. Stories are kept, without a channel. */
export function deleteChannel(d: AppData, id: string): AppData {
  const items = new Set(d.queue.filter((q) => q.channelId === id).map((q) => q.id));
  const next = deleteQueueItems(d, items);
  return {
    ...next,
    channels: without(next.channels, id),
    stories: next.stories.map((s) => (s.channelId === id ? { ...s, channelId: null } : s)),
  };
}

export function deleteStory(d: AppData, id: string): AppData {
  return {
    ...d,
    stories: without(d.stories, id),
    queue: d.queue.map((q) => (q.storyId === id ? { ...q, storyId: null } : q)),
    thumbnails: d.thumbnails.map((t) => (t.storyId === id ? { ...t, storyId: null } : t)),
  };
}

const mapScenes = (d: AppData, fn: (s: Story["scenes"][number]) => Story["scenes"][number]) =>
  d.stories.map((s) => ({ ...s, scenes: s.scenes.map(fn) }));

/** The name stays on dialogue lines, so no line loses its speaker. */
export function deleteCharacter(d: AppData, id: string): AppData {
  const name = d.characters.find((c) => c.id === id)?.name ?? "";
  return {
    ...d,
    characters: without(d.characters, id),
    stories: mapScenes(d, (sc) => ({
      ...sc,
      characterIds: sc.characterIds.filter((c) => c !== id),
      lines: sc.lines.map((l) => (l.speakerId === id ? { ...l, speakerId: null, speakerName: name } : l)),
    })),
  };
}

export function deleteLocation(d: AppData, id: string): AppData {
  return {
    ...d,
    locations: without(d.locations, id),
    stories: mapScenes(d, (sc) => (sc.locationId === id ? { ...sc, locationId: null } : sc)),
  };
}

export function deleteSymbol(d: AppData, id: string): AppData {
  return {
    ...d,
    symbols: without(d.symbols, id),
    stories: mapScenes(d, (sc) => ({ ...sc, symbolIds: sc.symbolIds.filter((s) => s !== id) })).map((s) => ({
      ...s,
      acts: s.acts.map((a) => ({
        ...a,
        symbolIds: a.symbolIds.filter((x) => x !== id),
        fields: a.fields.map((f) => (f.kind === "symbol" && f.value === id ? { ...f, value: "" } : f)),
      })),
    })),
  };
}

/** Moves an upload along queued -> uploaded -> live, stamping or clearing the times. */
export function setQueueStatus(
  d: AppData,
  id: string,
  status: QueueItem["status"],
  now = new Date(),
): AppData {
  const at = now.toISOString();
  return patchItem(d, "queue", id, (q) => ({
    ...q,
    status,
    uploadedAt: status === "queued" ? null : (q.uploadedAt ?? at),
    liveAt: status === "live" ? (q.liveAt ?? at) : null,
  }));
}

export function patchCrossPost(
  d: AppData,
  queueItemId: string,
  patch: Partial<CrossPost>,
): AppData {
  const existing = d.crossPosts.find((c) => c.queueItemId === queueItemId);
  const next = { ...(existing ?? blankCrossPost(queueItemId, d.settings.defaultHashtags)), ...patch };
  return {
    ...d,
    crossPosts: existing
      ? d.crossPosts.map((c) => (c.queueItemId === queueItemId ? next : c))
      : [...d.crossPosts, next],
  };
}

/** First colour slot no channel uses; reuses the least-used one after eight. */
export function nextColorSlot(channels: Channel[]): number {
  const counts = Array.from({ length: 8 }, (_, i) => channels.filter((c) => c.colorSlot === i).length);
  return counts.indexOf(Math.min(...counts));
}

export function hasDemo(d: AppData): boolean {
  return COLLECTIONS.some((k) => (d[k] as { demo?: boolean }[]).some((x) => x.demo));
}

/** Deletes only records still marked as demo; the user's own work stays. */
export function removeDemo(d: AppData): AppData {
  let next = d;
  for (const c of d.channels) {
    // A demo channel holding the user's own uploads becomes a normal channel instead.
    const own = d.queue.some((q) => q.channelId === c.id && !q.demo);
    if (c.demo) next = own ? patchItem(next, "channels", c.id, { demo: false }) : deleteChannel(next, c.id);
  }
  next = deleteQueueItems(next, new Set(next.queue.filter((q) => q.demo).map((q) => q.id)));
  for (const s of d.stories) if (s.demo) next = deleteStory(next, s.id);
  for (const c of d.characters) if (c.demo) next = deleteCharacter(next, c.id);
  for (const l of d.locations) if (l.demo) next = deleteLocation(next, l.id);
  for (const s of d.symbols) if (s.demo) next = deleteSymbol(next, s.id);
  return { ...next, thumbnails: next.thumbnails.filter((t) => !t.demo) };
}

function restoreFields<T extends object>(current: T, before: T | undefined, after: T | undefined): T {
  if (!before || !after || before === after) return current;
  if (current === after) return before;
  const out = { ...current };
  for (const key of Object.keys(before) as (keyof T)[]) {
    if (current[key] === after[key]) out[key] = before[key];
  }
  return out;
}

/**
 * Undoes one change without losing edits made after it: records the change
 * removed come back, and in records it altered, each field goes back unless
 * that field was edited again since.
 */
export function undoChange(current: AppData, before: AppData, after: AppData): AppData {
  const next = { ...current };
  for (const key of COLLECTIONS) {
    const b = before[key] as { id: string }[];
    const a = after[key] as { id: string }[];
    if (b === a) continue;
    const cur = current[key] as { id: string }[];
    const bById = new Map(b.map((x) => [x.id, x]));
    const aById = new Map(a.map((x) => [x.id, x]));
    const curIds = new Set(cur.map((x) => x.id));
    const merged = cur
      .filter((x) => !(aById.get(x.id) === x && !bById.has(x.id)))
      .map((x) => restoreFields(x, bById.get(x.id), aById.get(x.id)));
    b.forEach((x, i) => {
      if (!aById.has(x.id) && !curIds.has(x.id)) merged.splice(Math.min(i, merged.length), 0, x);
    });
    Object.assign(next, { [key]: merged });
  }
  if (before.settings !== after.settings && current.settings === after.settings) next.settings = before.settings;
  return next;
}
