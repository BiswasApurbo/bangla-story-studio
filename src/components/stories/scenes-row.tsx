"use client";

import { memo } from "react";
import { FOUND } from "@/components/library/hash";
import { Bn, Icon, cx } from "@/components/ui";
import { SCENE_STATUSES, type Scene, type SceneStatus } from "@/lib/schema";
import { clip } from "@/lib/text";
import { formatDuration } from "@/lib/time";
import { SceneEditor } from "./scenes-editor";
import { MoveButton } from "./scenes-lines";
import { STATUS_LABEL, focusSoon, inScene, moveScene, patchScene } from "./scenes-ops";

const STATUS_ON: Record<SceneStatus, string> = {
  todo: "bg-hover text-text",
  rendered: "bg-info/15 text-info",
  uploaded: "bg-good/15 text-good",
};

interface RowProps {
  storyId: string;
  scene: Scene;
  number: number;
  start: number;
  seconds: number;
  act: string;
  open: boolean;
  found: boolean;
  /** Neighbours in the list as filtered, so a move always changes what you see. */
  prevId: string | null;
  nextId: string | null;
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
  onMoved: (position: number) => void;
}

/** Memoised: typing in one scene must not redraw sixty others. */
export const SceneRow = memo(function SceneRow({
  storyId, scene, number, start, seconds, act, open, found, prevId, nextId, onToggle, onOpen, onMoved,
}: RowProps) {
  const name = scene.title || "Untitled scene";
  const move = (targetId: string | null) => {
    if (!targetId) return;
    onMoved(moveScene(storyId, scene.id, targetId));
    requestAnimationFrame(() => {
      const el = document.activeElement;
      const r = el?.getBoundingClientRect();
      if (r && (r.top < 90 || r.bottom > window.innerHeight - 90)) el?.scrollIntoView({ block: "center" });
    });
  };
  const setStatus = (status: SceneStatus) => {
    patchScene(storyId, scene.id, { status });
    // Under a status filter the row leaves the list; hand focus to its neighbour.
    requestAnimationFrame(() => {
      if (document.getElementById(scene.id)) return;
      const next = nextId ?? prevId;
      focusSoon(() => (next ? inScene(next, "[data-toggle]") : document.getElementById("add-scene")));
    });
  };

  return (
    <li
      id={scene.id}
      className={cx("scroll-mt-20 border-b border-line last:border-b-0 lg:scroll-mt-4", open && "bg-surface", found && FOUND)}
      onKeyDown={(e) => {
        if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        // Alt+Down is how a select is opened from the keyboard.
        if (e.target instanceof HTMLSelectElement) return;
        e.preventDefault();
        move(e.key === "ArrowUp" ? prevId : nextId);
      }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 py-2 sm:px-3">
        <h3 className="min-w-0 flex-[1_1_16rem] font-sans text-base">
          <button
            type="button"
            data-toggle
            aria-expanded={open}
            onClick={() => onToggle(scene.id)}
            className="flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-hover"
          >
            <span className="w-6 shrink-0 text-right text-muted tabular-nums">{number}</span>
            <span className="min-w-0 flex-1">
              <Bn className="block break-words">{name}</Bn>
              <span className="block text-sm font-normal text-muted">
                {act && <><Bn>{act}</Bn> · </>}
                <span className="tabular-nums">at {formatDuration(start)}, lasts {formatDuration(seconds)}</span>
              </span>
              {!open && scene.visual && <span className="hidden text-sm font-normal text-muted md:block">{clip(scene.visual, 90)}</span>}
            </span>
            <Icon name="down" className={cx("mt-0.5 size-5 text-muted transition-transform", open && "rotate-180")} />
          </button>
        </h3>
        <div className="ml-auto flex items-center gap-1">
          <div role="group" aria-label={`Status of scene ${number}`} className="flex rounded-lg border border-line bg-ink">
            {SCENE_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scene.status === s}
                onClick={() => scene.status !== s && setStatus(s)}
                className={cx(
                  "min-h-9 rounded-lg px-2 text-sm transition-colors sm:px-3",
                  scene.status === s ? cx("font-semibold", STATUS_ON[s]) : "text-muted hover:text-text",
                )}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
          <MoveButton label={`Move scene ${number} up`} icon="up" blocked={!prevId} onMove={() => move(prevId)} />
          <MoveButton label={`Move scene ${number} down`} icon="down" blocked={!nextId} onMove={() => move(nextId)} />
        </div>
      </div>
      {open && <SceneEditor storyId={storyId} scene={scene} neighbourId={nextId ?? prevId} onOpen={onOpen} />}
    </li>
  );
});
