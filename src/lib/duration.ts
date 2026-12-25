import type { Act, Scene, Settings, Story } from "./schema";
import { countSentences, countWords } from "./text";

export interface Pace {
  wpm: number;
  sentencePause: number;
}

export function paceFor(story: Pick<Story, "wpmOverride"> | null, settings: Settings): Pace {
  return { wpm: story?.wpmOverride ?? settings.wpm, sentencePause: settings.sentencePause };
}

/**
 * Whole seconds of narration. Each part is rounded before totals are summed, so
 * the total on screen always equals the sum of the parts on screen.
 */
export function estimateSeconds(value: string, pace: Pace): number {
  const words = countWords(value);
  if (words === 0 || pace.wpm <= 0) return 0;
  return Math.max(1, Math.round((words / pace.wpm) * 60 + countSentences(value) * pace.sentencePause));
}

/** Seconds a target word count would take, assuming nine-word sentences. */
export function secondsForWords(words: number, pace: Pace): number {
  if (words <= 0 || pace.wpm <= 0) return 0;
  return Math.round((words / pace.wpm) * 60 + (words / 9) * pace.sentencePause);
}

export interface BeatTotals {
  words: number;
  targetWords: number;
  seconds: number;
}

export function beatTotals(acts: Act[], pace: Pace): BeatTotals {
  return acts.reduce<BeatTotals>(
    (sum, act) => ({
      words: sum.words + countWords(act.content),
      targetWords: sum.targetWords + act.targetWords,
      seconds: sum.seconds + estimateSeconds(act.content, pace),
    }),
    { words: 0, targetWords: 0, seconds: 0 },
  );
}

export function sceneSeconds(scene: Pick<Scene, "durationOverride" | "lines">, pace: Pace): number {
  if (scene.durationOverride !== null) return Math.round(scene.durationOverride);
  return scene.lines.reduce((sum, line) => sum + estimateSeconds(line.text, pace), 0);
}

export function sceneTotals(scenes: Scene[], pace: Pace) {
  const byStatus = { todo: 0, rendered: 0, uploaded: 0 };
  let seconds = 0;
  let finishedSeconds = 0;
  for (const s of scenes) {
    const d = sceneSeconds(s, pace);
    seconds += d;
    byStatus[s.status] += 1;
    if (s.status !== "todo") finishedSeconds += d;
  }
  return { count: scenes.length, seconds, finishedSeconds, byStatus };
}

export type RangeState = "none" | "under" | "in" | "over";

export function rangeState(seconds: number, min: number, max: number): RangeState {
  if (max <= 0 && min <= 0) return "none";
  if (seconds < min) return "under";
  if (max > 0 && seconds > max) return "over";
  return "in";
}
