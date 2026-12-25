import { emptyData, type AppData, type Channel, type QueueItem } from "@/lib/schema";

export const NOW = new Date("2026-05-10T12:00:00+06:00");
export const at = (local: string) => new Date(`${local}+06:00`).toISOString();

export function channel(over: Partial<Channel> = {}): Channel {
  return {
    id: "c1", name: "গল্প", handle: "", tiktokHandle: "", type: "story", madeForKidsDefault: false,
    dailyCap: 3, dailyGoal: 1, cooldownMinutes: 0, limitedUntil: null, crossPost: true, colorSlot: 0,
    notes: "", demo: false, createdAt: at("2026-01-01T00:00:00"), ...over,
  };
}
export function item(id: string, over: Partial<QueueItem> = {}): QueueItem {
  return {
    id, channelId: "c1", storyId: null, title: `ভিডিও ${id}`, kind: "short", madeForKids: false,
    contentTag: "general", status: "queued", scheduledDate: null, uploadedAt: null, liveAt: null,
    url: "", notes: "", demo: false, createdAt: at("2026-05-01T00:00:00"), ...over,
  };
}
export const data = (over: Partial<AppData> = {}): AppData => ({ ...emptyData(), ...over });
