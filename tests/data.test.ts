import { describe, expect, it } from "vitest";
import {
  addItem, deleteChannel, deleteCharacter, deleteStory, deleteSymbol, hasDemo, patchItem, removeDemo, setQueueStatus, undoChange,
} from "@/lib/actions";
import { exportBackup, mergeBackup, parseBackup, parseData } from "@/lib/backup";
import { demoData } from "@/lib/demo";
import { search } from "@/lib/search";
import { contrastRatio, dimmed, readability, wrapText } from "@/lib/thumbnail";
import { NOW, channel, data, item } from "./helpers";

const demo = () => demoData(NOW);
/** Precomposed and decomposed forms, joiners, conjuncts, danda, taka. */
const TRICKY = "য় য\u09BC ো \u09C7\u09BE র‍্যাম উদ্‌যাপন স্ত্রী ক্ষ্ম জ্ঞ ঙ্ক্ষ ৎ ঁ ৳৫,০০০। “চাঁদ”";

describe("backup round trip", () => {
  it("returns identical data", () => {
    const d = demo();
    const back = parseBackup(exportBackup(d, NOW));
    expect(back.ok && back.data).toEqual(d);
    expect(back.ok && back.dropped).toBe(0);
  });
  it("keeps every Bangla code point as typed", () => {
    const d = patchItem(demo(), "stories", "demo_story_family", { title: TRICKY, moral: TRICKY });
    const back = parseBackup("\uFEFF" + exportBackup(d, NOW));
    const s = back.ok ? back.data.stories[0] : null;
    expect([...(s?.title ?? "")]).toEqual([...TRICKY]);
    expect(parseData(JSON.parse(JSON.stringify(d))).data.stories[0].moral).toBe(TRICKY);
  });
  it("refuses other files", () => {
    expect(parseBackup("{oops").ok).toBe(false);
    expect(parseBackup("[]").ok).toBe(false);
    expect(parseBackup('{"app":"other","data":{}}').ok).toBe(false);
    expect(parseBackup('{"app":"bangla-story-studio","schemaVersion":99,"data":{}}')).toMatchObject({ ok: false });
  });
  it("drops only broken records and unsafe values", () => {
    const { data: d, dropped } = parseData({
      channels: [channel(), { name: "no id" }, channel()],
      queue: [item("a", { url: "javascript:alert(1)" }), item("ghost", { channelId: "gone" })],
      thumbnails: [{ id: "t", image: "https://evil.example/x.png", textColor: "red;}" }],
      settings: { wpm: "fast", riskDays: 9999 },
    });
    expect(d.channels).toHaveLength(1);
    expect(d.queue.map((q) => [q.id, q.url])).toEqual([["a", ""]]);
    expect(d.thumbnails[0]).toMatchObject({ image: null, textColor: "#ffffff" });
    expect(d.settings).toMatchObject({ wpm: 130, riskDays: 60 });
    expect(dropped).toBe(3);
  });
  it("merges by id and keeps local settings", () => {
    const mine = data({ channels: [channel({ name: "পুরোনো" }), channel({ id: "c2" })] });
    const theirs = data({ channels: [channel({ name: "নতুন" }), channel({ id: "c3" })] });
    theirs.settings = { ...theirs.settings, wpm: 99 };
    const m = mergeBackup(mine, theirs);
    expect(m.channels.map((c) => [c.id, c.name])).toEqual([["c1", "নতুন"], ["c2", "গল্প"], ["c3", "গল্প"]]);
    expect(m.settings.wpm).toBe(130);
  });
});

describe("deletes", () => {
  it("removing a channel takes its uploads but keeps stories", () => {
    const d = deleteChannel(demo(), "demo_ch_story");
    expect(d.queue.some((q) => q.channelId === "demo_ch_story")).toBe(false);
    expect(d.stories[0].channelId).toBeNull();
  });
  it("removing a character keeps the speaker's name", () => {
    const d = deleteCharacter(demo(), "demo_char_rowshan");
    const lines = d.stories[0].scenes.flatMap((s) => s.lines).filter((l) => l.kind === "dialogue");
    expect(lines.some((l) => l.speakerId === null && l.speakerName === "রওশন ফুফু")).toBe(true);
  });
  it("removing a story or symbol leaves no dangling links", () => {
    for (const d of [deleteStory(demo(), "demo_story_family"), deleteSymbol(demo(), "demo_sym_compass")]) {
      expect(parseData(d).data).toEqual(d);
    }
    expect(JSON.stringify(deleteSymbol(demo(), "demo_sym_compass"))).not.toContain("demo_sym_compass");
  });
  it("undo restores the delete and keeps later edits", () => {
    const before = demo();
    const after = deleteChannel(before, "demo_ch_story");
    const later = addItem(patchItem(after, "channels", "demo_ch_kids", { name: "বদলানো" }), "channels", channel({ id: "mine" }));
    const undone = undoChange(later, before, after);
    expect(undone.channels.map((c) => c.id)).toEqual(["demo_ch_story", "demo_ch_kids", "demo_ch_agro", "mine"]);
    expect(undone.channels[1].name).toBe("বদলানো");
    expect(undone.queue).toEqual(before.queue);
    expect(undone.stories[0].channelId).toBe("demo_ch_story");
    expect(undoChange(after, before, after)).toEqual(before);
  });
  it("undo restores a story's scenes even after its title was edited", () => {
    const before = demo();
    const after = patchItem(before, "stories", "demo_story_family", { scenes: [] });
    const later = patchItem(after, "stories", "demo_story_family", { title: "নতুন নাম" });
    const story = undoChange(later, before, after).stories[0];
    expect(story.title).toBe("নতুন নাম");
    expect(story.scenes).toEqual(before.stories[0].scenes);
  });
  it("undo removes what an action added", () => {
    const before = data();
    const after = addItem(before, "channels", channel());
    expect(undoChange(after, before, after)).toEqual(before);
  });
});

describe("demo", () => {
  it("contains no analytics and is fully removable", () => {
    const d = demo();
    expect(d.analytics).toEqual([]);
    const clean = removeDemo(d);
    expect(hasDemo(clean)).toBe(false);
    expect(clean).toEqual(data());
  });
  it("editing a sample makes it the user's own", () => {
    const d = patchItem(demo(), "stories", "demo_story_family", { title: "আমার গল্প" });
    expect(removeDemo(d).stories.map((s) => [s.title, s.demo])).toEqual([["আমার গল্প", false]]);
  });
  it("removal keeps the user's own work", () => {
    const d = { ...demo(), queue: [...demo().queue, item("mine", { channelId: "demo_ch_agro" })] };
    const clean = removeDemo(d);
    expect(clean.queue.map((q) => q.id)).toEqual(["mine"]);
    expect(clean.channels.map((c) => [c.id, c.demo])).toEqual([["demo_ch_agro", false]]);
  });
});

it("status changes stamp and clear times", () => {
  const d = data({ channels: [channel()], queue: [item("a")] });
  const live = setQueueStatus(d, "a", "live", NOW);
  expect(live.queue[0]).toMatchObject({ uploadedAt: NOW.toISOString(), liveAt: NOW.toISOString() });
  expect(setQueueStatus(live, "a", "uploaded", new Date()).queue[0]).toMatchObject({ uploadedAt: NOW.toISOString(), liveAt: null });
  expect(setQueueStatus(live, "a", "queued").queue[0]).toMatchObject({ uploadedAt: null, liveAt: null });
});

describe("search", () => {
  it("finds Bangla in either encoding, titles first", () => {
    const hits = search(demo(), "বৃত্ত");
    expect(hits[0].title).toContain("বৃত্ত");
    expect(search(demo(), "জিপিএ 3.89")[0]).toMatchObject({ type: "Story" });
    const d = data({ channels: [channel({ name: "সময়" })] });
    expect(search(d, "সময\u09BC")).toHaveLength(1);
    expect(search(demo(), "  ")).toEqual([]);
    expect(search(demo(), "zzzz")).toEqual([]);
  });
});

describe("thumbnail", () => {
  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
    expect(dimmed("#ffffff", 50)).toBe("#808080");
  });
  it("wraps without losing or splitting letters", () => {
    const measure = (s: string) => [...s].length * 10;
    const lines = wrapText("যে বাক্স দেখে সবাই হেসেছিল", 120, measure);
    expect(lines.join(" ")).toBe("যে বাক্স দেখে সবাই হেসেছিল");
    expect(lines.every((l) => measure(l) <= 120)).toBe(true);
    const broken = wrapText("কৃচ্ছ্রসাধনস্বাস্থ্য", 60, measure);
    expect(broken.join("")).toBe("কৃচ্ছ্রসাধনস্বাস্থ্য");
    expect(broken.some((l) => l.endsWith("\u09CD") || /^\p{M}/u.test(l))).toBe(false);
  });
  it("uses the worst background for its verdict", () => {
    const t = demo().thumbnails[0];
    const plain = { ...t, outline: false };
    const by = (bg: string[], d = plain) => readability(d, 132, bg).find((c) => c.id === "contrast")?.level;
    expect(by(["#000000"])).toBe("good");
    expect(by(["#000000", "#eeeeee"])).toBe("bad");
    expect(by(["#eeeeee"], t)).toBe("warn");
    expect(by(["#555555"], { ...t, textColor: "#333333" })).toBe("bad");
    expect(readability({ ...t, headline: "" }, 132, ["#000000"])[0].level).toBe("bad");
  });
});
