import type { Channel, QueueItem } from "./schema";
import { addDays, dateKey, diffDays, startOfNextDay } from "./time";

function byAge(a: QueueItem, b: QueueItem): number {
  return Date.parse(a.createdAt) - Date.parse(b.createdAt);
}

/** The house rule: main videos first, then Shorts; oldest first inside each group. */
export function orderQueue(items: QueueItem[]): QueueItem[] {
  return items
    .filter((i) => i.status === "queued")
    .sort((a, b) => Number(a.kind === "short") - Number(b.kind === "short") || byAge(a, b));
}

/** Anything that reached YouTube today used up a slot, even if it is already live. */
export function uploadsOn(items: QueueItem[], day: string): QueueItem[] {
  return items.filter(
    (i) => i.status !== "queued" && i.uploadedAt !== null && dateKey(new Date(i.uploadedAt)) === day,
  );
}

export type CapState = "open" | "cooldown" | "capped" | "limited";
export interface CapStatus {
  state: CapState;
  used: number;
  cap: number;
  remaining: number;
  /** When the next upload is allowed; null when it is allowed now (or never, with a cap of 0). */
  nextAt: Date | null;
}

export function capStatus(channel: Channel, channelItems: QueueItem[], now: Date): CapStatus {
  const uploads = uploadsOn(channelItems, dateKey(now));
  const used = uploads.length;
  const base = { used, cap: channel.dailyCap, remaining: Math.max(0, channel.dailyCap - used) };

  if (channel.limitedUntil && Date.parse(channel.limitedUntil) > now.getTime()) {
    return { ...base, state: "limited", nextAt: new Date(channel.limitedUntil) };
  }
  if (base.remaining === 0) {
    return { ...base, state: "capped", nextAt: channel.dailyCap === 0 ? null : startOfNextDay(now) };
  }
  // Uploads from yesterday evening still count towards the cooldown.
  const last = Math.max(
    0,
    ...channelItems.flatMap((i) => (i.status !== "queued" && i.uploadedAt ? [Date.parse(i.uploadedAt)] : [])),
  );
  const ready = last + channel.cooldownMinutes * 60_000;
  if (last > 0 && ready > now.getTime()) return { ...base, state: "cooldown", nextAt: new Date(ready) };
  return { ...base, state: "open", nextAt: null };
}

/** What to upload today: due or undated items in house order, up to the slots left. */
export function todaysPlan(channel: Channel, channelItems: QueueItem[], now: Date): QueueItem[] {
  const today = dateKey(now);
  const status = capStatus(channel, channelItems, now);
  if (status.state === "limited" && status.nextAt && dateKey(status.nextAt) !== today) return [];
  return orderQueue(channelItems)
    .filter((i) => i.scheduledDate === null || i.scheduledDate <= today)
    .slice(0, status.remaining);
}

/** Days whose planned uploads (plus today's finished ones) exceed the cap. */
export function overbookedDays(channel: Channel, channelItems: QueueItem[], now: Date): Map<string, number> {
  const today = dateKey(now);
  const counts = new Map<string, number>([[today, uploadsOn(channelItems, today).length]]);
  for (const i of channelItems) {
    if (i.status !== "queued" || i.scheduledDate === null) continue;
    const day = i.scheduledDate < today ? today : i.scheduledDate;
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return new Map([...counts].filter(([, n]) => n > channel.dailyCap));
}

/**
 * Proposes a date for every undated item, in house order, filling the earliest
 * day with room. Dates the creator already chose are never moved.
 */
export function autoPlan(
  channel: Channel,
  channelItems: QueueItem[],
  now: Date,
  perDay = channel.dailyCap,
): Map<string, string> {
  const plan = new Map<string, string>();
  const limit = Math.min(perDay, channel.dailyCap);
  if (limit <= 0) return plan;
  const today = dateKey(now);
  const load = new Map<string, number>([[today, uploadsOn(channelItems, today).length]]);
  for (const i of channelItems) {
    if (i.status !== "queued" || i.scheduledDate === null) continue;
    const day = i.scheduledDate < today ? today : i.scheduledDate;
    load.set(day, (load.get(day) ?? 0) + 1);
  }
  let day = today;
  if (channel.limitedUntil && Date.parse(channel.limitedUntil) > now.getTime()) {
    day = dateKey(new Date(channel.limitedUntil));
  }
  for (const item of orderQueue(channelItems)) {
    if (item.scheduledDate !== null) continue;
    while ((load.get(day) ?? 0) >= limit) day = addDays(day, 1);
    plan.set(item.id, day);
    load.set(day, (load.get(day) ?? 0) + 1);
  }
  return plan;
}

export interface QueueRisk {
  channel: Channel;
  queued: number;
  overdue: number;
  /** Days the queue lasts at the channel's daily goal; null when it has no goal. */
  runwayDays: number | null;
  reasons: string[];
}

export function queueRisk(channel: Channel, channelItems: QueueItem[], now: Date, riskDays: number): QueueRisk {
  const today = dateKey(now);
  const queuedItems = channelItems.filter((i) => i.status === "queued");
  const queued = queuedItems.length;
  const overdueItems = queuedItems.filter((i) => i.scheduledDate !== null && i.scheduledDate < today);
  const runwayDays = channel.dailyGoal > 0 ? Math.floor(queued / channel.dailyGoal) : null;
  const reasons: string[] = [];
  if (runwayDays !== null && queued === 0) reasons.push("Queue is empty");
  else if (runwayDays !== null && runwayDays < riskDays) {
    reasons.push(`Only ${runwayDays} ${runwayDays === 1 ? "day" : "days"} of videos left`);
  }
  if (overdueItems.length > 0) {
    const oldest = Math.max(...overdueItems.map((i) => diffDays(i.scheduledDate as string, today)));
    reasons.push(`${overdueItems.length} overdue (oldest by ${oldest} ${oldest === 1 ? "day" : "days"})`);
  }
  if (overbookedDays(channel, channelItems, now).size > 0) reasons.push("A day is planned over the cap");
  if (channel.dailyGoal > channel.dailyCap) reasons.push("Daily goal is higher than the cap");
  return { channel, queued, overdue: overdueItems.length, runwayDays, reasons };
}
