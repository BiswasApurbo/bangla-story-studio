import type { AppData } from "./schema";
import { clip, compareKey } from "./text";

export type HitType =
  | "Channel" | "Story" | "Scene" | "Character" | "Location" | "Symbol" | "Thumbnail" | "Upload";
export interface SearchHit {
  type: HitType;
  id: string;
  title: string;
  snippet: string;
  href: string;
}

interface Doc extends SearchHit {
  body: string;
}

function docs(d: AppData): Doc[] {
  const make = (type: HitType, id: string, title: string, href: string, parts: string[]): Doc => ({
    type, id, title: title || "Untitled", href, snippet: "", body: parts.filter(Boolean).join(" · "),
  });
  return [
    ...d.channels.map((c) =>
      make("Channel", c.id, c.name, `/channels#${c.id}`, [c.handle, c.tiktokHandle, c.notes]),
    ),
    ...d.stories.flatMap((s) => [
      make("Story", s.id, s.title, `/stories/${s.id}`, [
        s.logline, s.moral, s.notes,
        ...s.acts.flatMap((a) => [a.content, ...a.fields.filter((f) => f.kind !== "symbol").map((f) => f.value)]),
      ]),
      ...s.scenes.map((x) =>
        make("Scene", x.id, x.title, `/stories/${s.id}/scenes#${x.id}`, [
          s.title, x.visual, ...x.lines.map((l) => l.text),
        ]),
      ),
    ]),
    ...d.characters.map((c) =>
      make("Character", c.id, c.name, `/library?tab=characters#${c.id}`, [c.role, c.designNotes, c.voiceNotes]),
    ),
    ...d.locations.map((l) =>
      make("Location", l.id, l.name, `/library?tab=locations#${l.id}`, [l.description, l.mood]),
    ),
    ...d.symbols.map((s) =>
      make("Symbol", s.id, s.name, `/library?tab=symbols#${s.id}`, [s.meaning, s.designNotes]),
    ),
    ...d.thumbnails.map((t) =>
      make("Thumbnail", t.id, t.name || t.headline, `/thumbnails?id=${t.id}`, [t.headline, t.amountA, t.amountB]),
    ),
    ...d.queue.map((q) => make("Upload", q.id, q.title, `/queue#${q.id}`, [q.notes, q.url])),
  ];
}

/** Every word must appear somewhere; title matches come first. */
export function search(data: AppData, query: string, limit = 30): SearchHit[] {
  const words = compareKey(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const scored: { doc: Doc; score: number }[] = [];
  for (const doc of docs(data)) {
    const title = compareKey(doc.title);
    const body = compareKey(doc.body);
    if (!words.every((w) => title.includes(w) || body.includes(w))) continue;
    const inTitle = words.filter((w) => title.includes(w)).length;
    scored.push({ doc, score: inTitle * 10 + (title.startsWith(words[0]) ? 5 : 0) });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ doc: { type, id, title, href, body } }) => ({ type, id, title, href, snippet: excerpt(body, words) }));
}

function excerpt(body: string, words: string[]): string {
  const tokens = body.split(/\s+/);
  const at = tokens.findIndex((t) => words.some((w) => compareKey(t).includes(w)));
  const start = Math.max(0, at - 4);
  return (start > 0 ? "…" : "") + clip(tokens.slice(start, start + 24).join(" "), 110);
}
