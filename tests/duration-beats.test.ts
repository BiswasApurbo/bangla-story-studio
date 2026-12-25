import { describe, expect, it } from "vitest";
import { actChecks, completeness } from "@/lib/beats";
import { beatTotals, estimateSeconds, rangeState, sceneSeconds, sceneTotals, secondsForWords } from "@/lib/duration";
import { emptyData } from "@/lib/schema";
import { TEMPLATES, createStory, duplicateStory } from "@/lib/templates";
import { formatDuration, parseDuration } from "@/lib/time";
import { countWords } from "@/lib/text";
import { NOW } from "./helpers";

const pace = { wpm: 120, sentencePause: 0 };
const words = (n: number) => Array.from({ length: n }, () => "শব্দ").join(" ");
const settings = emptyData().settings;

describe("duration", () => {
  it("follows words per minute", () => {
    expect(estimateSeconds(words(120), pace)).toBe(60);
    expect(estimateSeconds(words(120), { wpm: 240, sentencePause: 0 })).toBe(30);
    expect(estimateSeconds("", pace)).toBe(0);
    expect(estimateSeconds("।।", pace)).toBe(0);
  });
  it("adds a pause per sentence", () => {
    expect(estimateSeconds("এক দুই। তিন চার।", { wpm: 120, sentencePause: 1 })).toBe(4);
  });
  it("total equals the sum of the rounded parts", () => {
    const s = createStory({ templateId: "family", title: "t", channelId: null, now: NOW });
    const acts = s.acts.map((a, i) => ({ ...a, content: words(7 + i * 5) }));
    const t = beatTotals(acts, { wpm: 131, sentencePause: 0.4 });
    expect(t.seconds).toBe(acts.reduce((n, a) => n + estimateSeconds(a.content, { wpm: 131, sentencePause: 0.4 }), 0));
    expect(t.words).toBe(acts.reduce((n, a) => n + countWords(a.content), 0));
  });
  it("uses a manual scene length when set, including zero", () => {
    const line = { id: "l", kind: "narration" as const, speakerId: null, speakerName: "", text: words(120) };
    expect(sceneSeconds({ durationOverride: null, lines: [line] }, pace)).toBe(60);
    expect(sceneSeconds({ durationOverride: 0, lines: [line] }, pace)).toBe(0);
    const scene = {
      id: "s", actId: null, title: "", visual: "", characterIds: [], locationId: null, symbolIds: [],
      lines: [line], durationOverride: null, status: "todo" as const,
    };
    const t = sceneTotals([scene, { ...scene, id: "b", durationOverride: 15, status: "rendered" }], pace);
    expect(t).toEqual({ count: 2, seconds: 75, finishedSeconds: 15, byStatus: { todo: 1, rendered: 1, uploaded: 0 } });
  });
  it("classifies ranges", () => {
    expect(rangeState(10, 20, 30)).toBe("under");
    expect(rangeState(20, 20, 30)).toBe("in");
    expect(rangeState(31, 20, 30)).toBe("over");
    expect(rangeState(31, 0, 0)).toBe("none");
  });
  it("formats and parses times", () => {
    expect(formatDuration(75)).toBe("1:15");
    expect(formatDuration(3725)).toBe("1:02:05");
    expect(parseDuration("1:15")).toBe(75);
    expect(parseDuration("১:০২:০৫")).toBe(3725);
    expect(parseDuration("95")).toBe(95);
    expect(parseDuration("1:75")).toBeNull();
    expect(parseDuration("abc")).toBeNull();
  });
});

describe("templates", () => {
  it.each(TEMPLATES.filter((t) => t.maxSeconds > 0))("$nameEn: target words fit its own length range", (t) => {
    const n = t.acts.reduce((s, a) => s + a.words, 0);
    expect(rangeState(secondsForWords(n, settings), t.minSeconds, t.maxSeconds)).toBe("in");
    expect(new Set(t.acts.map((a) => a.key)).size).toBe(t.acts.length);
  });
  it("family story has all eleven acts in order", () => {
    expect(TEMPLATES[0].acts.map((a) => a.key)).toEqual([
      "hook", "childhood", "exam", "comparison", "sacrifice", "failure",
      "turning", "success", "ask", "payoff", "reconcile",
    ]);
  });
  it("duplicates with fresh ids", () => {
    const s = createStory({ templateId: "folklore", title: "ক", channelId: null, now: NOW });
    const d = duplicateStory(s, NOW);
    expect(d.id).not.toBe(s.id);
    expect(d.acts.some((a) => s.acts.some((b) => b.id === a.id))).toBe(false);
  });
});

describe("completeness", () => {
  const symbols = [{ id: "box" }];
  function full() {
    const s = createStory({ templateId: "family", title: "গল্প", channelId: null, now: NOW });
    s.logline = "ক";
    s.moral = "খ";
    s.acts = s.acts.map((a) => ({
      ...a,
      content: words(a.targetWords),
      symbolIds: a.key === "failure" ? ["box"] : [],
      fields: a.fields.map((f) => ({
        ...f,
        value: f.kind === "symbol" ? "box" : f.key === "result" ? "৩.৮৯" : f.key === "rivalResult" ? "৫.০০" : "৫ জন",
      })),
    }));
    return s;
  }
  it("starts near zero and reaches exactly 100", () => {
    const blank = createStory({ templateId: "family", title: "", channelId: null, now: NOW });
    expect(completeness(blank, settings, symbols).percent).toBe(0);
    const c = completeness(full(), settings, symbols);
    expect(c.story.filter((x) => !x.ok)).toEqual([]);
    expect(c.percent).toBe(100);
  });
  it("wants an exact number, in either script", () => {
    const s = full();
    const exam = s.acts.find((a) => a.key === "exam")!;
    const f = exam.fields.find((x) => x.key === "result")!;
    f.value = "ভালো ফল";
    expect(actChecks(exam, symbols).find((c) => c.id === "result")?.ok).toBe(false);
    f.value = "GPA 3.89";
    expect(actChecks(exam, symbols).find((c) => c.id === "result")?.ok).toBe(true);
  });
  it("notices equal exam results, even written differently", () => {
    const s = full();
    const exam = s.acts.find((a) => a.key === "exam")!;
    exam.fields.find((x) => x.key === "result")!.value = "5.0";
    expect(completeness(s, settings, symbols).story.find((c) => c.id === "exam-contrast")?.ok).toBe(false);
  });
  it("tracks the object from hook to payoff", () => {
    const s = full();
    s.acts.find((a) => a.key === "payoff")!.fields[0].value = "other";
    expect(completeness(s, settings, symbols).story.find((c) => c.id === "symbol-returns")?.ok).toBe(false);
    const t = full();
    t.acts.forEach((a) => (a.symbolIds = []));
    expect(completeness(t, settings, symbols).story.find((c) => c.id === "symbol-middle")?.ok).toBe(false);
  });
});
