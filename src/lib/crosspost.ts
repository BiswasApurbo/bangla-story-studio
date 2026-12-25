import type { AppData, Channel, CrossPost, QueueItem } from "./schema";
import { compareKey, graphemes } from "./text";

export const POST_CHECKS = [
  { key: "vertical", label: "Vertical 9:16 export, no black bars" },
  { key: "watermark", label: "No watermark or YouTube end screen" },
  { key: "sound", label: "Sound is allowed on TikTok" },
  { key: "cover", label: "Cover frame shows the headline" },
  { key: "caption", label: "Caption and hashtags checked" },
] as const;

export type CrossState = "waiting" | "ready" | "excluded" | "posted";
export interface CrossRow {
  item: QueueItem;
  channel: Channel;
  record: CrossPost | null;
  state: CrossState;
  /** Why it is excluded or still waiting. */
  reason: string;
  fresh: boolean;
}

export function crossPostId(queueItemId: string): string {
  return `xp_${queueItemId}`;
}

export function blankCrossPost(queueItemId: string, hashtags: string[]): CrossPost {
  return {
    id: crossPostId(queueItemId),
    queueItemId,
    status: "pending",
    priorityFresh: false,
    override: "auto",
    excludeReason: "",
    caption: "",
    hashtags: [...hashtags],
    checks: [],
    postedAt: null,
  };
}

const liveTime = (i: QueueItem) => Date.parse(i.liveAt ?? i.uploadedAt ?? i.createdAt);

/**
 * TikTok queue. Nothing is ready until it is live on YouTube. Toddler content
 * is always excluded. Of several videos with the same title, only the one
 * already posted (or else the earliest) goes through.
 */
export function crossPostRows(
  data: Pick<AppData, "queue" | "channels" | "crossPosts">,
  now: Date,
  freshHours: number,
): CrossRow[] {
  const records = new Map(data.crossPosts.map((c) => [c.queueItemId, c]));
  const channels = new Map(data.channels.map((c) => [c.id, c]));
  const items = data.queue.filter((i) => channels.get(i.channelId)?.crossPost);

  const keeper = new Map<string, QueueItem>();
  for (const i of items) {
    const rec = records.get(i.id);
    if (i.contentTag === "toddler" || rec?.override === "exclude") continue;
    const key = compareKey(i.title);
    if (key === "") continue;
    const cur = keeper.get(key);
    if (!cur || rank(i) < rank(cur) || (rank(i) === rank(cur) && liveTime(i) < liveTime(cur))) keeper.set(key, i);
  }
  function rank(i: QueueItem): number {
    if (records.get(i.id)?.status === "posted") return 0;
    return i.status === "live" ? 1 : 2;
  }

  const rows = items.map((item): CrossRow => {
    const record = records.get(item.id) ?? null;
    const age = now.getTime() - liveTime(item);
    const fresh = item.status === "live" && age >= 0 && age <= freshHours * 3_600_000;
    const base = { item, channel: channels.get(item.channelId) as Channel, record, fresh };
    if (record?.status === "posted") return { ...base, state: "posted", reason: "" };
    if (item.contentTag === "toddler") return { ...base, state: "excluded", reason: "Toddler content" };
    if (record?.override === "exclude") {
      return { ...base, state: "excluded", reason: record.excludeReason || "Excluded by you" };
    }
    const keep = keeper.get(compareKey(item.title));
    if (keep && keep.id !== item.id && record?.override !== "include") {
      return { ...base, state: "excluded", reason: "Duplicate title" };
    }
    if (item.status !== "live") {
      return {
        ...base,
        state: "waiting",
        reason: item.status === "uploaded" ? "On YouTube, not public yet" : "Not on YouTube yet",
      };
    }
    return { ...base, state: "ready", reason: "" };
  });

  // Flagged first, then recently live, then oldest live first.
  return rows.sort(
    (a, b) =>
      Number(b.record?.priorityFresh ?? false) - Number(a.record?.priorityFresh ?? false) ||
      Number(b.fresh) - Number(a.fresh) ||
      liveTime(a.item) - liveTime(b.item),
  );
}

/**
 * Reads tags split by commas, "#" or (with neither) spaces:
 * "বাংলা গল্প, #anim" -> ["#বাংলাগল্প", "#anim"]. Vowel signs and joiners survive.
 */
export function parseHashtags(input: string): string[] {
  const parts = /[,\n#]/.test(input) ? input.split(/[,\n]|(?=#)/) : input.split(/\s+/);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const body = p.replace(/[^\p{L}\p{M}\p{N}_\u200C\u200D]/gu, "");
    const key = compareKey(body);
    if (key === "" || seen.has(key)) continue;
    seen.add(key);
    out.push(`#${body}`);
  }
  return out;
}

export function buildCaption(caption: string, hashtags: string[]): string {
  return [caption.trim(), hashtags.join(" ")].filter(Boolean).join("\n\n");
}

export function captionLength(value: string): number {
  return graphemes(value).length;
}
