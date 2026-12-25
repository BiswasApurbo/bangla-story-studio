import { describe, expect, it } from "vitest";
import { demoData } from "@/lib/demo";
import { generateScenes, moveItem, scenesFromAct, scenesToCsv, scenesToJson, scenesToMarkdown } from "@/lib/scenes";
import { sceneTotals } from "@/lib/duration";
import { NOW } from "./helpers";

const d = demoData(NOW);
const story = d.stories[0];
const pace = { wpm: 130, sentencePause: 0.4 };
const ctx = { characters: d.characters, locations: d.locations, symbols: d.symbols, pace };
const squash = (s: string) => s.replace(/\s+/g, "");

describe("scene generation", () => {
  it("keeps every word of the act", () => {
    for (const act of story.acts.filter((a) => a.content)) {
      const scenes = scenesFromAct(act, pace, []);
      const text = scenes.flatMap((s) => s.lines).map((l) => (l.kind === "dialogue" ? `${l.speakerName}:${l.text}` : l.text)).join("");
      expect(squash(text)).toBe(squash(act.content));
    }
  });
  it("finds dialogue and links known speakers", () => {
    const lines = scenesFromAct(story.acts[0], pace, d.characters).flatMap((s) => s.lines);
    const talk = lines.filter((l) => l.kind === "dialogue");
    expect(talk).toHaveLength(1);
    expect(talk[0].speakerId).toBe("demo_char_rowshan");
    expect(talk[0].text.startsWith("“")).toBe(true);
  });
  it("does not mistake a plain colon for dialogue", () => {
    const act = { ...story.acts[0], content: "সময়: সকাল দশটা।" };
    expect(scenesFromAct(act, pace, [])[0].lines[0].kind).toBe("narration");
  });
  it("missing mode never touches existing scenes", () => {
    const next = generateScenes(story, pace, d.characters, "missing");
    expect(next).toEqual(story.scenes);
    const extra = { ...story.scenes[0], id: "loose", actId: null };
    expect(generateScenes({ ...story, scenes: [...story.scenes, extra] }, pace, [], "replace").at(-1)).toEqual(extra);
  });
  it("moves items safely", () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    const same = [1, 2];
    expect(moveItem(same, 0, 5)).toBe(same);
  });
});

describe("exports", () => {
  it("CSV has a BOM, quotes safely and parses back", () => {
    const s = { ...story, scenes: [{ ...story.scenes[0], title: 'ক্ষমা, "শেষ"', visual: "এক\nদুই" }] };
    const csv = scenesToCsv(s, ctx);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const rows = parseCsv(csv.slice(1));
    expect(rows).toHaveLength(2);
    expect(rows[1][2]).toBe('ক্ষমা, "শেষ"');
    expect(rows[1][9]).toBe("এক\nদুই");
  });
  it("JSON totals match the app's totals", () => {
    const j = JSON.parse(scenesToJson(story, ctx));
    expect(j.totalSeconds).toBe(sceneTotals(story.scenes, pace).seconds);
    expect(j.scenes.reduce((n: number, s: { seconds: number }) => n + s.seconds, 0)).toBe(j.totalSeconds);
    expect(j.scenes[0].lines[0].text).toBe(story.scenes[0].lines[0].text);
  });
  it("Markdown carries the Bangla through", () => {
    const md = scenesToMarkdown(story, ctx);
    expect(md).toContain("# এক বাক্স বৃত্ত");
    expect(md).toContain("**রওশন ফুফু:** “এটা কী এনেছিস?");
  });
});

function parseCsv(s: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1)!.push(cell); cell = ""; }
    else if (c === "\r" && s[i + 1] === "\n") { rows.at(-1)!.push(cell); cell = ""; rows.push([]); i++; }
    else cell += c;
  }
  return rows.filter((r) => r.length > 0);
}
