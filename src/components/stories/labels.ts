import type { RangeState } from "@/lib/duration";
import { STORY_STAGES, type StoryStage } from "@/lib/schema";
import { formatDuration } from "@/lib/time";

export const STAGE_LABEL: Record<StoryStage, string> = {
  idea: "Idea · ভাবনা",
  beats: "Beat sheet · কাহিনি",
  scenes: "Scenes · দৃশ্য",
  production: "In production · নির্মাণ চলছে",
  ready: "Ready to upload · আপলোডের জন্য তৈরি",
  published: "Published · প্রকাশিত",
};

export const STAGE_OPTIONS = STORY_STAGES.map((value) => ({ value, label: STAGE_LABEL[value] }));

export const RANGE_TONE = { none: "accent", under: "warn", in: "good", over: "bad" } as const satisfies Record<RangeState, string>;

export function rangeText(min: number, max: number): string {
  if (min <= 0 && max <= 0) return "no length range set";
  if (max <= 0) return `at least ${formatDuration(min)}`;
  return `${formatDuration(min)} to ${formatDuration(max)}`;
}

export function rangeAdvice(state: RangeState, seconds: number, min: number, max: number): string {
  if (state === "under") return `${formatDuration(min - seconds)} short of the minimum`;
  if (state === "over") return `${formatDuration(seconds - max)} over the maximum`;
  return state === "in" ? "Inside the length range" : "No length range set";
}
