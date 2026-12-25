import { actSymbolIds } from "@/lib/beats";
import type { Scene, Story } from "@/lib/schema";

export const LIBRARY_KINDS = ["characters", "locations", "symbols"] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];

const inScene: Record<LibraryKind, (s: Scene, id: string) => boolean> = {
  characters: (s, id) => s.characterIds.includes(id) || s.lines.some((l) => l.speakerId === id),
  locations: (s, id) => s.locationId === id,
  symbols: (s, id) => s.symbolIds.includes(id),
};

export interface Usage {
  story: Story;
  scenes: number;
  /** Positions in the beat sheet, in act order. Symbols only. */
  acts: number[];
}

/** Every story that uses a library item, in scenes or (for symbols) in acts. */
export function usageOf(stories: Story[], kind: LibraryKind, id: string): Usage[] {
  return stories
    .map((story) => ({
      story,
      scenes: story.scenes.filter((s) => inScene[kind](s, id)).length,
      acts: kind === "symbols" ? story.acts.flatMap((a, i) => (actSymbolIds(a).includes(id) ? [i] : [])) : [],
    }))
    .filter((u) => u.scenes > 0 || u.acts.length > 0);
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
