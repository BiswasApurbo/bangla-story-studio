import type { Act, Character, Location, Scene, SceneLine, Story, SymbolicObject } from "./schema";
import { actSymbolIds } from "./beats";
import { estimateSeconds, sceneSeconds, sceneTotals, type Pace } from "./duration";
import { newId } from "./ids";
import { compareKey, splitSentences } from "./text";
import { formatDuration } from "./time";

/** `নাম: "সংলাপ"`: a short name, a colon, then quoted speech on its own line. */
const DIALOGUE = /^\s*([\p{L}\p{M}\u200C\u200D .'-]{1,40}?)\s*[:：]\s*(["“‘'«].+)$/u;

function toLine(raw: string, characters: Character[]): SceneLine {
  const text = raw.trim();
  const m = text.match(DIALOGUE);
  if (!m) return { id: newId("line"), kind: "narration", speakerId: null, speakerName: "", text };
  const speaker = m[1].trim();
  const known = characters.find((c) => c.name && compareKey(c.name) === compareKey(speaker));
  return {
    id: newId("line"),
    kind: "dialogue",
    speakerId: known?.id ?? null,
    speakerName: known ? "" : speaker,
    text: m[2],
  };
}

/** Breaks one act into speakable units: a dialogue line stays whole, narration splits by sentence. */
function units(content: string): string[] {
  return content
    .split(/\n+/)
    .filter((p) => p.trim() !== "")
    .flatMap((p) => (DIALOGUE.test(p.trim()) ? [p] : splitSentences(p)))
    .filter((u) => u.trim() !== "");
}

export function scenesFromAct(
  act: Act,
  pace: Pace,
  characters: Character[],
  targetSeconds = 25,
): Scene[] {
  const groups: SceneLine[][] = [];
  let current: SceneLine[] = [];
  let length = 0;
  for (const u of units(act.content)) {
    const line = toLine(u, characters);
    const secs = estimateSeconds(line.text, pace);
    if (current.length > 0 && length + secs > targetSeconds) {
      groups.push(current);
      current = [];
      length = 0;
    }
    current.push(line);
    length += secs;
  }
  if (current.length > 0) groups.push(current);
  if (groups.length === 0) groups.push([]);

  const name = act.titleBn || act.titleEn || "দৃশ্য";
  return groups.map((lines, i) => ({
    id: newId("scene"),
    actId: act.id,
    title: groups.length > 1 ? `${name} ${i + 1}` : name,
    durationOverride: null,
    visual: "",
    lines,
    characterIds: [...new Set(lines.flatMap((l) => (l.speakerId ? [l.speakerId] : [])))],
    locationId: null,
    symbolIds: i === 0 ? actSymbolIds(act) : [],
    status: "todo" as const,
  }));
}

/**
 * Builds the shot list in act order.
 * - "missing" keeps every existing scene and only fills acts that have none.
 * - "replace" starts again from the beat sheet (scenes with no act are kept).
 */
export function generateScenes(
  story: Story,
  pace: Pace,
  characters: Character[],
  mode: "missing" | "replace",
  targetSeconds = 25,
): Scene[] {
  const known = new Set(story.acts.map((a) => a.id));
  const out: Scene[] = [];
  for (const act of story.acts) {
    const existing = story.scenes.filter((s) => s.actId === act.id);
    if (mode === "missing" && existing.length > 0) out.push(...existing);
    else if (act.content.trim() !== "") out.push(...scenesFromAct(act, pace, characters, targetSeconds));
  }
  out.push(...story.scenes.filter((s) => s.actId === null || !known.has(s.actId)));
  return out;
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export interface ExportContext {
  characters: Character[];
  locations: Location[];
  symbols: SymbolicObject[];
  pace: Pace;
}

function rows(story: Story, ctx: ExportContext) {
  let clock = 0;
  return story.scenes.map((s, i) => {
    const seconds = sceneSeconds(s, ctx.pace);
    const start = clock;
    clock += seconds;
    const act = story.acts.find((a) => a.id === s.actId);
    const names = (ids: string[], list: { id: string; name: string }[]) =>
      ids.flatMap((id) => list.find((x) => x.id === id)?.name ?? []);
    return {
      number: i + 1,
      act: act ? act.titleBn || act.titleEn : "",
      title: s.title,
      start,
      seconds,
      status: s.status,
      location: ctx.locations.find((l) => l.id === s.locationId)?.name ?? "",
      characters: names(s.characterIds, ctx.characters),
      symbols: names(s.symbolIds, ctx.symbols),
      visual: s.visual,
      lines: s.lines.map((l) => ({
        kind: l.kind,
        speaker: ctx.characters.find((c) => c.id === l.speakerId)?.name ?? l.speakerName,
        text: l.text,
      })),
    };
  });
}

function lineText(l: { kind: string; speaker: string; text: string }): string {
  return l.kind === "dialogue" ? `${l.speaker || "?"}: ${l.text}` : l.text;
}

export function scenesToJson(story: Story, ctx: ExportContext): string {
  return JSON.stringify(
    {
      story: story.title,
      logline: story.logline,
      wordsPerMinute: ctx.pace.wpm,
      totalSeconds: sceneTotals(story.scenes, ctx.pace).seconds,
      scenes: rows(story, ctx),
    },
    null,
    2,
  );
}

function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Starts with a byte-order mark, without which Excel shows Bangla as garbage. */
export function scenesToCsv(story: Story, ctx: ExportContext): string {
  const header = [
    "Scene", "Act", "Title", "Start", "Duration (s)", "Status",
    "Location", "Characters", "Symbols", "Visual", "Lines",
  ];
  const body = rows(story, ctx).map((r) => [
    r.number, r.act, r.title, formatDuration(r.start), r.seconds, r.status,
    r.location, r.characters.join("; "), r.symbols.join("; "), r.visual, r.lines.map(lineText).join("\n"),
  ]);
  return "\uFEFF" + [header, ...body].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function scenesToMarkdown(story: Story, ctx: ExportContext): string {
  const total = sceneTotals(story.scenes, ctx.pace);
  const out = [`# ${story.title || "Untitled story"}`, ""];
  if (story.logline) out.push(`> ${story.logline.replace(/\n/g, "\n> ")}`, "");
  out.push(`**Scenes:** ${total.count} · **Runtime:** ${formatDuration(total.seconds)} · **Pace:** ${ctx.pace.wpm} wpm`, "");
  let act = "";
  for (const r of rows(story, ctx)) {
    if (r.act && r.act !== act) out.push(`## ${r.act}`, "");
    act = r.act;
    out.push(`### ${r.number}. ${r.title || "Untitled scene"}`, "");
    out.push(`- **Time:** ${formatDuration(r.start)} → ${formatDuration(r.start + r.seconds)} (${r.seconds}s)`);
    out.push(`- **Status:** ${r.status}`);
    if (r.location) out.push(`- **Location:** ${r.location}`);
    if (r.characters.length) out.push(`- **Characters:** ${r.characters.join(", ")}`);
    if (r.symbols.length) out.push(`- **Symbols:** ${r.symbols.join(", ")}`);
    if (r.visual) out.push(`- **Visual:** ${r.visual.replace(/\n/g, " ")}`);
    out.push("");
    for (const l of r.lines) {
      out.push(l.kind === "dialogue" ? `**${l.speaker || "?"}:** ${l.text}` : l.text, "");
    }
  }
  return out.join("\n");
}
