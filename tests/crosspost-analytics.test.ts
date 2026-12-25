import { describe, expect, it } from "vitest";
import { patchCrossPost, setQueueStatus } from "@/lib/actions";
import { dailySeries, performers, totals, upsertEntry } from "@/lib/analytics";
import { buildCaption, captionLength, crossPostRows, parseHashtags } from "@/lib/crosspost";
import type { AnalyticsEntry } from "@/lib/schema";
import { NOW, at, channel, data, item } from "./helpers";

const live = (id: string, when: string, over = {}) =>
  item(id, { status: "live", uploadedAt: at(when), liveAt: at(when), ...over });
const states = (d: ReturnType<typeof data>) =>
  crossPostRows(d, NOW, 48).map((r) => [r.item.id, r.state, r.reason]);

describe("cross-post queue", () => {
  it("requires YouTube to be live first", () => {
    const d = data({ channels: [channel()], queue: [item("q"), item("u", { status: "uploaded", uploadedAt: at("2026-05-10T08:00:00") })] });
    expect(states(d).map((s) => s[1])).toEqual(["waiting", "waiting"]);
    expect(states(setQueueStatus(d, "q", "live", NOW)).find((s) => s[0] === "q")?.[1]).toBe("ready");
  });
  it("puts the priority flag first, then fresh, then oldest", () => {
    let d = data({
      channels: [channel()],
      queue: [live("old", "2026-05-01T00:00:00"), live("older", "2026-04-01T00:00:00"), live("fresh", "2026-05-09T20:00:00")],
    });
    expect(states(d).map((s) => s[0])).toEqual(["fresh", "older", "old"]);
    d = patchCrossPost(d, "old", { priorityFresh: true });
    expect(states(d).map((s) => s[0])).toEqual(["old", "fresh", "older"]);
  });
  it("never lets toddler content through, even when forced", () => {
    const d = patchCrossPost(
      data({ channels: [channel()], queue: [live("t", "2026-05-09T00:00:00", { contentTag: "toddler" })] }),
      "t", { override: "include" },
    );
    expect(states(d)).toEqual([["t", "excluded", "Toddler content"]]);
  });
  it("keeps one of several duplicates and allows an override", () => {
    const d = data({
      channels: [channel()],
      queue: [live("a", "2026-05-02T00:00:00", { title: "একই নাম" }), live("b", "2026-05-01T00:00:00", { title: "একই নাম!" })],
    });
    expect(Object.fromEntries(states(d).map((s) => [s[0], s[1]]))).toEqual({ a: "excluded", b: "ready" });
    const posted = patchCrossPost(d, "a", { status: "posted" });
    expect(Object.fromEntries(states(posted).map((s) => [s[0], s[1]]))).toEqual({ a: "posted", b: "excluded" });
    const forced = patchCrossPost(d, "a", { override: "include" });
    expect(states(forced).every((s) => s[1] === "ready")).toBe(true);
  });
  it("a live copy beats an older one still waiting", () => {
    const d = data({
      channels: [channel()],
      queue: [item("wait", { title: "ক", createdAt: at("2026-01-01T00:00:00") }), live("live", "2026-05-01T00:00:00", { title: "ক" })],
    });
    expect(Object.fromEntries(states(d).map((s) => [s[0], s[1]]))).toEqual({ wait: "excluded", live: "ready" });
  });
  it("skips channels that do not cross-post", () => {
    expect(states(data({ channels: [channel({ crossPost: false })], queue: [live("a", "2026-05-01T00:00:00")] }))).toEqual([]);
  });
  it("builds captions with intact Bangla tags", () => {
    expect(parseHashtags("বাংলা গল্প, #anim #মা_বাবা")).toEqual(["#বাংলাগল্প", "#anim", "#মা_বাবা"]);
    expect(parseHashtags("গল্প স্ত্রী গল্প")).toEqual(["#গল্প", "#স্ত্রী"]);
    expect(parseHashtags(" # , ")).toEqual([]);
    expect(buildCaption(" হ্যালো ", ["#ক"])).toBe("হ্যালো\n\n#ক");
    expect(captionLength("ক্ষমা")).toBe(2);
  });
});

describe("analytics", () => {
  const e = (id: string, q: string, date: string, views: number, over: Partial<AnalyticsEntry> = {}): AnalyticsEntry => ({
    id, queueItemId: q, platform: "youtube", date, views, subs: 1, note: "", ...over,
  });
  it("adds up exactly what was entered", () => {
    expect(totals([])).toEqual({ views: 0, subs: 0 });
    expect(totals([e("1", "a", "2026-05-01", 10), e("2", "a", "2026-05-02", 5, { subs: -2 })])).toEqual({ views: 15, subs: -1 });
  });
  it("leaves unlogged days empty instead of zero", () => {
    expect(dailySeries([e("1", "a", "2026-05-01", 10), e("2", "b", "2026-05-03", 0)], "views", "2026-05-01", "2026-05-03")).toEqual([
      { date: "2026-05-01", value: 10 }, { date: "2026-05-02", value: null }, { date: "2026-05-03", value: 0 },
    ]);
  });
  it("replaces a second entry for the same video, platform and day", () => {
    const list = [e("1", "a", "2026-05-01", 10)];
    expect(upsertEntry(list, e("2", "a", "2026-05-01", 25))).toEqual([e("2", "a", "2026-05-01", 25)]);
    expect(upsertEntry(list, e("3", "a", "2026-05-01", 5, { platform: "tiktok" }))).toHaveLength(2);
    const two = [...list, e("9", "a", "2026-05-02", 1)];
    expect(upsertEntry(two, e("9", "a", "2026-05-01", 7))).toEqual([e("9", "a", "2026-05-01", 7)]);
  });
  it("detects standouts only with enough videos", () => {
    const items = ["a", "b", "c", "d"].map((id) => item(id));
    const two = performers([e("1", "a", "2026-05-01", 100), e("2", "b", "2026-05-01", 1)], items);
    expect(two.map((p) => p.standout)).toEqual([false, false]);
    const p = performers(
      [e("1", "a", "2026-05-01", 900), e("2", "b", "2026-05-01", 100), e("3", "c", "2026-05-01", 120)], items,
    );
    expect(p.map((x) => [x.item.id, x.standout])).toEqual([["a", true], ["c", false], ["b", false]]);
    expect(performers([], items)).toEqual([]);
  });
});
