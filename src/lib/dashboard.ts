import type { AppData, Channel, QueueItem, Story, StoryStage } from "./schema";
import { STORY_STAGES } from "./schema";
import { capStatus, queueRisk, todaysPlan, type CapStatus, type QueueRisk } from "./queue";

export interface ChannelToday {
  channel: Channel;
  status: CapStatus;
  plan: QueueItem[];
  risk: QueueRisk;
}

export function channelsToday(data: AppData, now: Date): ChannelToday[] {
  return data.channels.map((channel) => {
    const items = data.queue.filter((q) => q.channelId === channel.id);
    return {
      channel,
      status: capStatus(channel, items, now),
      plan: todaysPlan(channel, items, now),
      risk: queueRisk(channel, items, now, data.settings.riskDays),
    };
  });
}

/** Worst first: empty or short queues, then overdue ones. */
export function queuesAtRisk(rows: ChannelToday[]): QueueRisk[] {
  return rows
    .map((r) => r.risk)
    .filter((r) => r.reasons.length > 0)
    .sort((a, b) => (a.runwayDays ?? Infinity) - (b.runwayDays ?? Infinity) || b.overdue - a.overdue);
}

export function storiesByStage(stories: Story[]): { stage: StoryStage; stories: Story[] }[] {
  return STORY_STAGES.map((stage) => ({
    stage,
    stories: stories
      .filter((s) => s.stage === stage)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
  }));
}

/** Days since the last export, or null when there has never been one. */
export function daysSinceBackup(lastExportAt: string | null, now: Date): number | null {
  if (!lastExportAt) return null;
  return Math.max(0, Math.floor((now.getTime() - Date.parse(lastExportAt)) / 86_400_000));
}
