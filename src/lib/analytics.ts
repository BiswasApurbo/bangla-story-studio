import type { AnalyticsEntry, Platform, QueueItem } from "./schema";
import { addDays, diffDays } from "./time";

/** Everything here only adds up entries the user typed in. Nothing is estimated. */

export interface AnalyticsFilter {
  from?: string;
  to?: string;
  platform?: Platform | "all";
  itemIds?: Set<string>;
}

export function filterEntries(entries: AnalyticsEntry[], f: AnalyticsFilter): AnalyticsEntry[] {
  return entries.filter(
    (e) =>
      (!f.from || e.date >= f.from) &&
      (!f.to || e.date <= f.to) &&
      (!f.platform || f.platform === "all" || e.platform === f.platform) &&
      (!f.itemIds || f.itemIds.has(e.queueItemId)),
  );
}

export function totals(entries: AnalyticsEntry[]) {
  return entries.reduce((s, e) => ({ views: s.views + e.views, subs: s.subs + e.subs }), { views: 0, subs: 0 });
}

/** One value per day; days with no entry are null (unknown), never zero. */
export function dailySeries(
  entries: AnalyticsEntry[],
  metric: "views" | "subs",
  from: string,
  to: string,
): { date: string; value: number | null }[] {
  const byDay = new Map<string, number>();
  for (const e of entries) byDay.set(e.date, (byDay.get(e.date) ?? 0) + e[metric]);
  const days = Math.max(0, diffDays(from, to));
  return Array.from({ length: days + 1 }, (_, i) => {
    const date = addDays(from, i);
    return { date, value: byDay.get(date) ?? null };
  });
}

export interface Performer {
  item: QueueItem;
  views: number;
  subs: number;
  loggedDays: number;
  viewsPerDay: number;
  /** Views per logged day against the median of the others in view; null when too few to compare. */
  versusMedian: number | null;
  standout: boolean;
}

export const STANDOUT_AT = 1.5;
export const MIN_TO_COMPARE = 3;

export function performers(entries: AnalyticsEntry[], items: QueueItem[]): Performer[] {
  const list = items.flatMap((item): Performer[] => {
    const own = entries.filter((e) => e.queueItemId === item.id);
    if (own.length === 0) return [];
    const { views, subs } = totals(own);
    const loggedDays = new Set(own.map((e) => e.date)).size;
    return [{ item, views, subs, loggedDays, viewsPerDay: views / loggedDays, versusMedian: null, standout: false }];
  });
  if (list.length >= MIN_TO_COMPARE) {
    const mid = median(list.map((p) => p.viewsPerDay));
    for (const p of list) {
      if (mid > 0) {
        p.versusMedian = p.viewsPerDay / mid;
        p.standout = p.versusMedian >= STANDOUT_AT;
      }
    }
  }
  return list.sort((a, b) => b.views - a.views || b.subs - a.subs);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** One entry per video, platform and day: logging again replaces the old numbers. */
export function upsertEntry(entries: AnalyticsEntry[], entry: AnalyticsEntry): AnalyticsEntry[] {
  const same = (e: AnalyticsEntry) =>
    e.id !== entry.id &&
    e.queueItemId === entry.queueItemId &&
    e.platform === entry.platform &&
    e.date === entry.date;
  const rest = entries.filter((e) => !same(e));
  return rest.some((e) => e.id === entry.id)
    ? rest.map((e) => (e.id === entry.id ? entry : e))
    : [...rest, entry];
}
