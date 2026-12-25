import { COLLECTIONS, SCHEMA_VERSION, appDataSchema, emptyData, type AppData, type CollectionKey } from "./schema";

export const APP_ID = "bangla-story-studio";

export function exportBackup(data: AppData, now = new Date()): string {
  return JSON.stringify(
    { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data },
    null,
    2,
  );
}

export type ParsedBackup =
  | { ok: true; data: AppData; exportedAt: string | null; counts: Record<CollectionKey, number>; dropped: number }
  | { ok: false; error: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Cleans up references to records that do not exist. */
export function repairReferences(d: AppData): AppData {
  const ids = (k: CollectionKey) => new Set((d[k] as { id: string }[]).map((x) => x.id));
  const channels = ids("channels");
  const stories = ids("stories");
  const characters = ids("characters");
  const locations = ids("locations");
  const symbols = ids("symbols");
  const queue = d.queue
    .filter((q) => channels.has(q.channelId))
    .map((q) => (q.storyId && !stories.has(q.storyId) ? { ...q, storyId: null } : q));
  const queueIds = new Set(queue.map((q) => q.id));
  const seenCross = new Set<string>();
  return {
    ...d,
    queue,
    stories: d.stories.map((s) => ({
      ...s,
      channelId: s.channelId && channels.has(s.channelId) ? s.channelId : null,
      acts: s.acts.map((a) => ({ ...a, symbolIds: a.symbolIds.filter((x) => symbols.has(x)) })),
      scenes: s.scenes.map((sc) => ({
        ...sc,
        actId: sc.actId && s.acts.some((a) => a.id === sc.actId) ? sc.actId : null,
        locationId: sc.locationId && locations.has(sc.locationId) ? sc.locationId : null,
        characterIds: sc.characterIds.filter((x) => characters.has(x)),
        symbolIds: sc.symbolIds.filter((x) => symbols.has(x)),
        lines: sc.lines.map((l) => (l.speakerId && !characters.has(l.speakerId) ? { ...l, speakerId: null } : l)),
      })),
    })),
    thumbnails: d.thumbnails.map((t) => (t.storyId && !stories.has(t.storyId) ? { ...t, storyId: null } : t)),
    crossPosts: d.crossPosts.filter((c) => {
      if (!queueIds.has(c.queueItemId) || seenCross.has(c.queueItemId)) return false;
      seenCross.add(c.queueItemId);
      return true;
    }),
    analytics: d.analytics.filter((a) => queueIds.has(a.queueItemId)),
  };
}

export function parseData(raw: unknown): { data: AppData; dropped: number } {
  const parsed = appDataSchema.parse(isObject(raw) ? raw : {});
  const data = repairReferences(parsed);
  const inCount = COLLECTIONS.reduce((n, k) => {
    const list = isObject(raw) ? raw[k] : null;
    return n + (Array.isArray(list) ? list.length : 0);
  }, 0);
  const outCount = COLLECTIONS.reduce((n, k) => n + data[k].length, 0);
  return { data, dropped: inCount - outCount };
}

export function parseBackup(json: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(json.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  if (!isObject(raw) || raw.app !== APP_ID || !isObject(raw.data)) {
    return { ok: false, error: "This is not a Bangla Story Studio backup." };
  }
  if (typeof raw.schemaVersion === "number" && raw.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: "This backup comes from a newer version of the app. Update the app first." };
  }
  const { data, dropped } = parseData(raw.data);
  const counts = Object.fromEntries(COLLECTIONS.map((k) => [k, data[k].length])) as Record<CollectionKey, number>;
  return {
    ok: true,
    data,
    exportedAt: typeof raw.exportedAt === "string" && !Number.isNaN(Date.parse(raw.exportedAt)) ? raw.exportedAt : null,
    counts,
    dropped,
  };
}

/** Adds the backup to what is here. Same id: the backup's copy wins. Settings stay as they are. */
export function mergeBackup(current: AppData, incoming: AppData): AppData {
  const out = { ...current };
  for (const key of COLLECTIONS) {
    const next = new Map((current[key] as { id: string }[]).map((x) => [x.id, x]));
    for (const x of incoming[key] as { id: string }[]) next.set(x.id, x);
    Object.assign(out, { [key]: [...next.values()] });
  }
  return repairReferences(out);
}

export function wipe(current: AppData): AppData {
  return { ...emptyData(), settings: current.settings };
}
