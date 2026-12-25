"use client";

import Link from "next/link";
import { Badge, Bn, Button, DemoBadge, Icon, Panel, cx } from "@/components/ui";
import type { Story } from "@/lib/schema";
import type { Draft } from "./form";
import { FOUND } from "./hash";
import { PaletteView } from "./palette";
import { plural, type LibraryKind, type Usage } from "./usage";

const storyName = (s: Story) => s.title || "Untitled story";
const linkClass = "inline-flex min-h-9 items-center underline decoration-control underline-offset-4 hover:decoration-accent";

export function LibraryCard({
  kind, item, usage, storyCount, found, onEdit, onDelete,
}: {
  kind: LibraryKind;
  item: Draft;
  usage: Usage[];
  storyCount: number;
  found: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const name = item.name || "Unnamed";
  const facts = kind === "characters" ? [item.role, item.age] : kind === "locations" ? [item.mood] : [];
  const notes: [string, string][] =
    kind === "characters"
      ? [["Design", item.designNotes], ["Voice", item.voiceNotes]]
      : kind === "locations"
        ? [["", item.description]]
        : [["Meaning", item.meaning], ["Design", item.designNotes]];
  return (
    <li id={item.id} className={cx("rounded-xl", found && FOUND)}>
      <Panel className="flex h-full flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl break-words"><Bn>{name}</Bn></h2>
            {facts.some(Boolean) && <p className="text-sm break-words text-muted">{facts.filter(Boolean).join(" · ")}</p>}
          </div>
          <DemoBadge show={item.demo} />
        </div>

        {item.doNotReuse && (
          <div className="space-y-2">
            <Badge tone="accent"><Icon name="lock" className="size-4" /> Do not reuse</Badge>
            {item.doNotReuseReason && <p className="text-sm break-words text-muted">{item.doNotReuseReason}</p>}
            {usage.length > 1 && (
              <p className="flex items-start gap-2 text-warn">
                <Icon name="warn" className="mt-1 size-4" />
                <span className="min-w-0 break-words">
                  Already in {usage.length} stories: {usage.map((u) => storyName(u.story)).join(", ")}. Keep it in one.
                </span>
              </p>
            )}
          </div>
        )}

        {notes.some(([, v]) => v) && (
          <dl className="space-y-2">
            {notes.filter(([, v]) => v).map(([label, value]) => (
              <div key={label}>
                <dt className={label ? "text-sm text-muted" : "sr-only"}>{label || "Description"}</dt>
                <dd className="break-words whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        <PaletteView colors={item.palette} />

        {kind === "symbols" ? <SymbolTracker usage={usage} storyCount={storyCount} /> : <UsedIn usage={usage} />}

        <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
          <Button small onClick={onEdit} aria-label={`Edit ${name}`}><Icon name="edit" className="size-4" /> Edit</Button>
          <Button small variant="ghost" className="ml-auto" onClick={onDelete} aria-label={`Delete ${name}`}>
            <Icon name="trash" className="size-4" /> Delete
          </Button>
        </div>
      </Panel>
    </li>
  );
}

function UsedIn({ usage }: { usage: Usage[] }) {
  if (usage.length === 0) return <p className="text-sm text-muted">Not used in any story yet.</p>;
  return (
    <div>
      <h3 className="font-sans text-sm font-normal text-muted">Used in</h3>
      <ul>
        {usage.map((u) => (
          <li key={u.story.id} className="flex flex-wrap items-center gap-x-2">
            <Link href={`/stories/${u.story.id}/scenes`} className={linkClass}><Bn>{storyName(u.story)}</Bn></Link>
            <span className="text-sm text-muted">{plural(u.scenes, "scene")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SymbolTracker({ usage, storyCount }: { usage: Usage[]; storyCount: number }) {
  const others = storyCount - usage.length;
  return (
    <div className="space-y-4">
      <h3 className="font-sans text-sm font-normal text-muted">Where it appears</h3>
      {usage.map(({ story, acts, scenes }) => {
        const returns = acts.length > 1;
        return (
          <div key={story.id}>
            <Link href={`/stories/${story.id}`} className={linkClass}><Bn>{storyName(story)}</Bn></Link>
            {acts.length > 0 && (
              <ol className="mt-1 flex flex-wrap gap-x-1.5 gap-y-1.5">
                {acts.map((i, at) => (
                  <li key={story.acts[i].id} className="flex items-center gap-1.5">
                    {at > 0 && <span aria-hidden="true" className="stitch h-0.5 w-6 text-accent" />}
                    <span className="rounded-md bg-accent/15 px-2 py-1 text-sm">
                      <span className="text-accent tabular-nums">{i + 1}.</span>{" "}
                      <Bn>{story.acts[i].titleBn || story.acts[i].titleEn || "Untitled act"}</Bn>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p className={cx("mt-1.5 flex items-start gap-2 text-sm", returns ? "text-good" : "text-warn")}>
              <Icon name={returns ? "check" : "warn"} className="mt-0.5 size-4" />
              {returns
                ? `Returns after act ${acts[0] + 1}, last seen in act ${acts[acts.length - 1] + 1} of ${story.acts.length}.`
                : acts.length === 1
                  ? `Seen only in act ${acts[0] + 1} of ${story.acts.length}. It does not return yet.`
                  : "In scenes only. No act of the beat sheet mentions it."}
            </p>
            <p className="text-sm text-muted">{scenes > 0 ? `Tagged in ${plural(scenes, "scene")}.` : "Not tagged in any scene."}</p>
          </div>
        );
      })}
      {others > 0 && (
        <p className="text-sm text-muted">
          {usage.length === 0
            ? "Not used in any story yet. Pick it in a story's beat sheet."
            : `Not used in ${plural(others, "other story", "other stories")}.`}
        </p>
      )}
      {storyCount === 0 && <p className="text-sm text-muted">No stories yet.</p>}
    </div>
  );
}
