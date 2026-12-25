import type { QueueItem } from "./schema";
import { compareKey, similarity } from "./text";

export interface DuplicateHit {
  item: QueueItem;
  level: "exact" | "similar";
  sameChannel: boolean;
}

export const SIMILAR_AT = 0.82;

/** Exact matches first, then same-channel, then closest. */
export function findDuplicates(
  title: string,
  items: QueueItem[],
  opts: { excludeId?: string; channelId?: string } = {},
): DuplicateHit[] {
  const key = compareKey(title);
  if (key === "") return [];
  return items
    .filter((i) => i.id !== opts.excludeId)
    .map((item) => ({ item, score: compareKey(item.title) === key ? 1 : similarity(title, item.title) }))
    .filter(({ item, score }) => score >= SIMILAR_AT && compareKey(item.title) !== "")
    .map(({ item, score }) => ({
      hit: {
        item,
        level: compareKey(item.title) === key ? ("exact" as const) : ("similar" as const),
        sameChannel: item.channelId === opts.channelId,
      },
      score,
    }))
    .sort(
      (a, b) =>
        Number(b.hit.level === "exact") - Number(a.hit.level === "exact") ||
        Number(b.hit.sameChannel) - Number(a.hit.sameChannel) ||
        b.score - a.score,
    )
    .map((x) => x.hit);
}
