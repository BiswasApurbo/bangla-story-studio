"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { patchStory } from "@/lib/actions";
import type { Story } from "@/lib/schema";
import { update, useData } from "@/lib/store";
import { getTemplate } from "@/lib/templates";
import { Bn, DemoBadge, EmptyState, Icon, LinkButton, SelectField, TextArea, cx } from "../ui";
import { STAGE_OPTIONS } from "./labels";

/** Header and tabs shared by the beat sheet and the scene list. */
export function StoryFrame({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const path = usePathname();
  const d = useData();
  const story = d.stories.find((s) => s.id === id);

  if (!story) {
    return (
      <EmptyState page title="This story is not here" action={<LinkButton href="/stories" variant="primary">Back to stories</LinkButton>}>
        It may have been deleted, or it was made in another browser. Import a backup to bring it back.
      </EmptyState>
    );
  }

  const set = (patch: Partial<Story>) => update((x) => patchStory(x, id, patch));
  const template = getTemplate(story.templateId);
  const base = `/stories/${id}`;
  const tabs = [
    { href: base, en: "Beat sheet", bn: "কাহিনি" },
    { href: `${base}/scenes`, en: "Scenes", bn: "দৃশ্য" },
  ];

  return (
    <>
      <header className="mb-6">
        <h1 className="sr-only">{story.title || "Untitled story"}</h1>
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href="/stories" className="inline-flex min-h-9 items-center rounded text-muted hover:text-text">
            <span aria-hidden="true" className="mr-1.5">←</span> All stories
          </Link>
          <span className="text-sm text-muted">
            <Bn>{template.nameBn}</Bn> · {template.nameEn}
          </span>
          <DemoBadge show={story.demo} />
          <span className="flex flex-wrap gap-2 sm:ml-auto">
            <LinkButton small href={`/thumbnails?story=${id}`}>
              <Icon name="thumbnails" className="size-4" /> Thumbnail
            </LinkButton>
            <LinkButton small href={`/queue?new=1&story=${id}&kind=${template.kind}`}>
              <Icon name="queue" className="size-4" /> Add to queue
            </LinkButton>
          </span>
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_14rem_17rem]">
          <TextArea
            className="sm:col-span-2 xl:col-span-1"
            label="Title · শিরোনাম"
            rows={1}
            value={story.title}
            placeholder="Untitled story"
            // A title is one line; pasted line breaks become spaces.
            onValue={(title) => set({ title: title.replace(/\r?\n/g, " ") })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) e.preventDefault();
            }}
            inputClassName="font-display text-xl font-semibold"
          />
          <SelectField
            label="Channel · চ্যানেল"
            value={story.channelId ?? ""}
            onValue={(v) => set({ channelId: v || null })}
            options={[
              { value: "", label: "No channel" },
              ...d.channels.map((c) => ({ value: c.id, label: c.name || "Unnamed channel" })),
            ]}
          />
          <SelectField label="Stage · ধাপ" value={story.stage} onValue={(stage) => set({ stage })} options={STAGE_OPTIONS} />
        </div>
        <nav aria-label="Story" className="mt-5 flex gap-1 border-b border-line">
          {tabs.map((t) => {
            const active = path === t.href;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative inline-flex min-h-11 items-center rounded-t-lg px-3 sm:px-4",
                  active ? "font-semibold text-text" : "text-muted hover:bg-hover hover:text-text",
                )}
              >
                <span>
                  {t.en} · <Bn>{t.bn}</Bn>
                </span>
                {active && <span aria-hidden="true" className="stitch absolute inset-x-3 -bottom-px h-0.5 text-accent" />}
              </Link>
            );
          })}
        </nav>
      </header>
      {children}
    </>
  );
}
