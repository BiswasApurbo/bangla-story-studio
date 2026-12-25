"use client";

import { Button, Icon, IconButton, cx, inputClass } from "@/components/ui";
import { estimateSeconds, type Pace } from "@/lib/duration";
import { newId } from "@/lib/ids";
import { moveItem } from "@/lib/scenes";
import type { Character, Scene, SceneLine } from "@/lib/schema";
import { formatDuration } from "@/lib/time";
import { deleteLine, focusSoon, inScene, patchScene } from "./scenes-ops";

export function SceneLines({
  storyId, scene, characters, pace,
}: {
  storyId: string;
  scene: Scene;
  characters: Character[];
  pace: Pace;
}) {
  const patchLine = (id: string, patch: Partial<SceneLine>) =>
    patchScene(storyId, scene.id, (s) => ({
      ...s,
      lines: s.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      characterIds:
        patch.speakerId && !s.characterIds.includes(patch.speakerId) ? [...s.characterIds, patch.speakerId] : s.characterIds,
    }));

  const add = (kind: SceneLine["kind"]) => {
    const id = newId("line");
    patchScene(storyId, scene.id, (s) => ({
      ...s,
      lines: [...s.lines, { id, kind, speakerId: null, speakerName: "", text: "" }],
    }));
    focusSoon(() => inScene(scene.id, `[data-line="${id}"] ${kind === "dialogue" ? "[data-speaker]" : "textarea"}`));
  };

  const remove = (i: number) => {
    const near = scene.lines[i + 1] ?? scene.lines[i - 1];
    deleteLine(storyId, scene.id, scene.lines[i].id);
    focusSoon(() => inScene(scene.id, near ? `[data-line="${near.id}"] textarea` : "[data-add-line]"));
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-muted">Narration and dialogue</legend>
      {scene.lines.length > 0 && (
        <ol className="mb-3 space-y-4">
          {scene.lines.map((l, i) => {
            const n = i + 1;
            const move = (to: number) =>
              patchScene(storyId, scene.id, (s) => ({ ...s, lines: moveItem(s.lines, i, to) }));
            // A speaker deleted elsewhere falls back to the free-text name.
            const speaker = characters.some((c) => c.id === l.speakerId) ? (l.speakerId as string) : "";
            return (
              <li key={l.id} data-line={l.id} className="grid gap-2 border-l-2 border-line pl-3 md:grid-cols-[11rem_minmax(0,1fr)]">
                <div className="flex min-w-0 gap-2 md:flex-col">
                  <select
                    aria-label={`Line ${n} type`}
                    value={l.kind}
                    onChange={(e) =>
                      patchLine(l.id, e.target.value === "dialogue"
                        ? { kind: "dialogue" }
                        : { kind: "narration", speakerId: null, speakerName: "" })
                    }
                    className={cx(inputClass, "min-w-0 flex-1 md:flex-none")}
                  >
                    <option value="narration">Narration</option>
                    <option value="dialogue">Dialogue</option>
                  </select>
                  {l.kind === "dialogue" && (
                    <div className="flex min-w-0 flex-1 flex-col gap-2 md:flex-none">
                      <select
                        data-speaker
                        aria-label={`Line ${n} speaker`}
                        value={speaker}
                        onChange={(e) =>
                          patchLine(l.id, e.target.value ? { speakerId: e.target.value, speakerName: "" } : { speakerId: null })
                        }
                        className={inputClass}
                      >
                        <option value="">Other name</option>
                        {characters.map((c) => (
                          <option key={c.id} value={c.id}>{c.name || "Unnamed"}</option>
                        ))}
                      </select>
                      {speaker === "" && (
                        <input
                          aria-label={`Line ${n} speaker name`}
                          placeholder="Speaker name"
                          value={l.speakerName}
                          onChange={(e) => patchLine(l.id, { speakerName: e.target.value })}
                          className={inputClass}
                        />
                      )}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <textarea
                    aria-label={`Line ${n} text`}
                    rows={2}
                    value={l.text}
                    placeholder={l.kind === "dialogue" ? "What they say" : "What the narrator says"}
                    onChange={(e) => patchLine(l.id, { text: e.target.value })}
                    className={cx(inputClass, "field-sizing-content min-h-18 resize-y font-story text-lg")}
                  />
                  <div className="flex items-center gap-1">
                    <span className="mr-auto text-sm text-muted tabular-nums">
                      {formatDuration(estimateSeconds(l.text, pace))}
                    </span>
                    <MoveButton label={`Move line ${n} up`} icon="up" blocked={i === 0} onMove={() => move(i - 1)} />
                    <MoveButton label={`Move line ${n} down`} icon="down" blocked={n === scene.lines.length} onMove={() => move(i + 1)} />
                    <IconButton label={`Delete line ${n}`} onClick={() => remove(i)}>
                      <Icon name="trash" />
                    </IconButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        <Button small data-add-line onClick={() => add("narration")}><Icon name="plus" className="size-4" /> Narration</Button>
        <Button small onClick={() => add("dialogue")}><Icon name="plus" className="size-4" /> Dialogue</Button>
      </div>
    </fieldset>
  );
}

/** Stays focusable at the ends of the list: a disabled button would drop keyboard focus. */
export function MoveButton({
  label, icon, blocked, onMove,
}: {
  label: string;
  icon: "up" | "down";
  blocked: boolean;
  onMove: () => void;
}) {
  return (
    <IconButton
      label={label}
      aria-disabled={blocked}
      onClick={() => !blocked && onMove()}
      className="aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
    >
      <Icon name={icon} />
    </IconButton>
  );
}
