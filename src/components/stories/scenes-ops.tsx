import { patchStory } from "@/lib/actions";
import { newId } from "@/lib/ids";
import { moveItem } from "@/lib/scenes";
import type { Scene, SceneStatus } from "@/lib/schema";
import { getData, update } from "@/lib/store";
import { toast } from "@/lib/toast";

export const STATUS_LABEL: Record<SceneStatus, string> = {
  todo: "To do",
  rendered: "Rendered",
  uploaded: "Uploaded",
};

export function patchScenes(storyId: string, fn: (scenes: Scene[]) => Scene[]) {
  update((d) => patchStory(d, storyId, (s) => ({ ...s, scenes: fn(s.scenes) })));
}

export function patchScene(storyId: string, sceneId: string, patch: Partial<Scene> | ((s: Scene) => Scene)) {
  patchScenes(storyId, (list) =>
    list.map((s) => (s.id !== sceneId ? s : typeof patch === "function" ? patch(s) : { ...s, ...patch })),
  );
}

export const scenesOf = (storyId: string): Scene[] => getData().stories.find((s) => s.id === storyId)?.scenes ?? [];

export function blankScene(): Scene {
  return {
    id: newId("scene"), actId: null, title: "", durationOverride: null, visual: "", lines: [],
    characterIds: [], locationId: null, symbolIds: [], status: "todo",
  };
}

/** Puts the scene where `targetId` is now. Returns its new position, from 1. */
export function moveScene(storyId: string, sceneId: string, targetId: string): number {
  patchScenes(storyId, (list) =>
    moveItem(list, list.findIndex((s) => s.id === sceneId), list.findIndex((s) => s.id === targetId)),
  );
  return scenesOf(storyId).findIndex((s) => s.id === sceneId) + 1;
}

/** The copy is new work, so it starts as "to do". Returns its id. */
export function duplicateScene(storyId: string, sceneId: string): string {
  const id = newId("scene");
  patchScenes(storyId, (list) =>
    list.flatMap((s) =>
      s.id === sceneId
        ? [s, { ...s, id, status: "todo" as const, lines: s.lines.map((l) => ({ ...l, id: newId("line") })) }]
        : [s],
    ),
  );
  return id;
}

function insertAt<T>(list: T[], at: number, item: T): T[] {
  return [...list.slice(0, at), item, ...list.slice(at)];
}

/**
 * These two put back only what was removed. The store's record-level undo would
 * skip the whole story if anything else in it was edited in the meantime.
 */
export function deleteScene(storyId: string, sceneId: string) {
  const at = scenesOf(storyId).findIndex((s) => s.id === sceneId);
  const scene = scenesOf(storyId)[at];
  if (!scene) return;
  patchScenes(storyId, (list) => list.filter((s) => s.id !== sceneId));
  toast(`Scene ${at + 1} deleted`, {
    action: {
      label: "Undo",
      run: () => patchScenes(storyId, (list) => (list.some((s) => s.id === sceneId) ? list : insertAt(list, at, scene))),
    },
  });
}

export function deleteLine(storyId: string, sceneId: string, lineId: string) {
  const lines = scenesOf(storyId).find((s) => s.id === sceneId)?.lines ?? [];
  const at = lines.findIndex((l) => l.id === lineId);
  const line = lines[at];
  if (!line) return;
  patchScene(storyId, sceneId, (s) => ({ ...s, lines: s.lines.filter((l) => l.id !== lineId) }));
  if (line.text === "") return;
  toast("Line deleted", {
    action: {
      label: "Undo",
      run: () =>
        patchScene(storyId, sceneId, (s) =>
          s.lines.some((l) => l.id === lineId) ? s : { ...s, lines: insertAt(s.lines, at, line) },
        ),
    },
  });
}

/** Runs once the change is on the page, so focus is never left on a removed control. */
export function focusSoon(find: () => HTMLElement | null | undefined) {
  requestAnimationFrame(() => find()?.focus());
}

export const inScene = (sceneId: string, selector: string) =>
  document.getElementById(sceneId)?.querySelector<HTMLElement>(selector) ?? null;
