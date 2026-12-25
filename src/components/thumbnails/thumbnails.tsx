"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { addItem, patchItem } from "@/lib/actions";
import { newId } from "@/lib/ids";
import type { ThumbnailDesign } from "@/lib/schema";
import { getData, update, updateWithUndo, useData } from "@/lib/store";
import { Bn, Button, DemoBadge, EmptyState, Icon, PageHeader, cx } from "../ui";
import { Editor } from "./editor";

function blank(storyId: string | null): ThumbnailDesign {
  const at = new Date().toISOString();
  const story = getData().stories.find((s) => s.id === storyId);
  return {
    id: newId("thumb"), storyId: story?.id ?? null, name: story?.title ?? "", format: "16:9", layout: "split",
    headline: story?.title ?? "", amountA: "", amountALabel: "", amountB: "", amountBLabel: "", font: "baloo",
    headlineSize: 132, textColor: "#ffffff", accentColor: "#ffc53d", bgFrom: "#1b1030", bgTo: "#5a1230",
    outline: true, image: null, imageDim: 45, demo: false, createdAt: at, updatedAt: at,
  };
}

export function Thumbnails() {
  const d = useData();
  const router = useRouter();
  const params = useSearchParams();
  // Coming from a story: open its design, or offer to start one.
  const forStory = params.get("id") ? undefined : d.stories.find((s) => s.id === params.get("story"));
  const selected = forStory
    ? (d.thumbnails.find((t) => t.storyId === forStory.id) ?? null)
    : (d.thumbnails.find((t) => t.id === params.get("id")) ?? d.thumbnails[0] ?? null);

  const open = (id: string) => router.replace(`/thumbnails?id=${id}`, { scroll: false });
  const add = (t: ThumbnailDesign) => {
    update((x) => addItem(x, "thumbnails", t));
    open(t.id);
  };
  const create = () => add(blank(forStory?.id ?? null));

  return (
    <>
      <PageHeader
        bn="থাম্বনেইল"
        title="Thumbnails"
        intro="Write the headline, set the two amounts against each other, and check it at phone size before you export."
        actions={
          <Button variant="primary" onClick={create}>
            <Icon name="plus" /> New thumbnail
          </Button>
        }
      />
      {!selected ? (
        <EmptyState title={forStory ? `No thumbnail for “${forStory.title || "Untitled"}” yet` : "No thumbnails yet"} action={<Button variant="primary" onClick={create}>Design a thumbnail</Button>}>
          Start with the headline. Everything stays editable, and you export a PNG when it is ready.
        </EmptyState>
      ) : (
        <>
          <ul aria-label="Your thumbnails" className="mb-6 flex flex-wrap gap-2">
            {d.thumbnails.map((t) => (
              <li key={t.id} className="max-w-full">
                <button
                  type="button"
                  aria-current={t.id === selected.id ? "true" : undefined}
                  onClick={() => open(t.id)}
                  className={cx(
                    "flex min-h-11 max-w-full items-center gap-2 rounded-lg border px-3 text-left",
                    t.id === selected.id ? "border-accent bg-raised" : "border-line text-muted hover:bg-hover",
                  )}
                >
                  <Bn className="truncate py-1">{t.name || t.headline || "Untitled"}</Bn>
                  <span className="text-sm text-muted">{t.format}</span>
                  <DemoBadge show={t.demo} />
                </button>
              </li>
            ))}
          </ul>
          <Editor
            key={selected.id}
            design={selected}
            onChange={(patch) =>
              update((x) => patchItem(x, "thumbnails", selected.id, { ...patch, updatedAt: new Date().toISOString() }))
            }
            onDuplicate={() =>
              add({ ...selected, id: newId("thumb"), name: `${selected.name || selected.headline} (copy)`, demo: false, createdAt: new Date().toISOString() })
            }
            onDelete={() =>
              updateWithUndo("Thumbnail deleted", (x) => ({ ...x, thumbnails: x.thumbnails.filter((t) => t.id !== selected.id) }))
            }
          />
        </>
      )}
    </>
  );
}
