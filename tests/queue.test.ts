import { describe, expect, it } from "vitest";
import { findDuplicates } from "@/lib/duplicates";
import { autoPlan, capStatus, orderQueue, overbookedDays, queueRisk, todaysPlan } from "@/lib/queue";
import { dateKey } from "@/lib/time";
import { NOW, at, channel, item } from "./helpers";

const up = (id: string, when: string) => item(id, { status: "uploaded", uploadedAt: at(when) });

it("orders main first, then Shorts oldest first", () => {
  const list = [
    item("s-new", { createdAt: at("2026-05-09T10:00:00") }),
    item("m-new", { kind: "main", createdAt: at("2026-05-09T11:00:00") }),
    item("s-old", { createdAt: at("2026-05-02T10:00:00") }),
    item("m-old", { kind: "main", createdAt: at("2026-05-03T10:00:00") }),
    item("done", { status: "live" }),
  ];
  expect(orderQueue(list).map((i) => i.id)).toEqual(["m-old", "m-new", "s-old", "s-new"]);
});

describe("cap", () => {
  it("counts only today's uploads, by local day", () => {
    const items = [
      up("a", "2026-05-10T00:05:00"),
      up("b", "2026-05-09T23:55:00"),
      item("c", { status: "live", uploadedAt: at("2026-05-10T09:00:00") }),
    ];
    const s = capStatus(channel(), items, NOW);
    expect(s).toMatchObject({ state: "open", used: 2, remaining: 1, nextAt: null });
  });
  it("is capped until local midnight", () => {
    const s = capStatus(channel({ dailyCap: 1 }), [up("a", "2026-05-10T09:00:00")], NOW);
    expect(s.state).toBe("capped");
    expect(dateKey(s.nextAt!)).toBe("2026-05-11");
  });
  it("cools down after the latest upload, across midnight too", () => {
    const c = channel({ cooldownMinutes: 60 });
    expect(capStatus(c, [up("a", "2026-05-10T11:30:00")], NOW)).toMatchObject({
      state: "cooldown", nextAt: new Date(at("2026-05-10T12:30:00")),
    });
    expect(capStatus(c, [up("a", "2026-05-10T10:59:00")], NOW).state).toBe("open");
    const early = new Date(at("2026-05-10T00:10:00"));
    expect(capStatus(c, [up("a", "2026-05-09T23:50:00")], early).state).toBe("cooldown");
  });
  it("a platform limit wins, then expires", () => {
    const c = channel({ limitedUntil: at("2026-05-10T18:00:00") });
    expect(capStatus(c, [], NOW).state).toBe("limited");
    expect(capStatus(c, [], new Date(at("2026-05-10T18:00:01"))).state).toBe("open");
  });
  it("a cap of zero never opens", () => {
    expect(capStatus(channel({ dailyCap: 0 }), [], NOW)).toMatchObject({ state: "capped", nextAt: null });
  });
});

describe("planning", () => {
  it("today's plan skips future dates and respects slots left", () => {
    const items = [
      up("x", "2026-05-10T08:00:00"),
      item("main-later", { kind: "main", scheduledDate: "2026-05-12" }),
      item("s1", { createdAt: at("2026-05-01T00:00:00") }),
      item("s2", { createdAt: at("2026-05-02T00:00:00"), scheduledDate: "2026-05-09" }),
      item("s3", { createdAt: at("2026-05-03T00:00:00") }),
    ];
    expect(todaysPlan(channel(), items, NOW).map((i) => i.id)).toEqual(["s1", "s2"]);
    expect(todaysPlan(channel({ limitedUntil: at("2026-05-11T08:00:00") }), items, NOW)).toEqual([]);
  });
  it("auto-plan never exceeds the cap and never moves chosen dates", () => {
    const items = [
      up("x", "2026-05-10T08:00:00"),
      item("fixed", { scheduledDate: "2026-05-11" }),
      ...["1", "2", "3", "4"].map((n) => item(n, { createdAt: at(`2026-05-0${n}T00:00:00`) })),
    ];
    const plan = autoPlan(channel({ dailyCap: 2 }), items, NOW);
    expect(Object.fromEntries(plan)).toEqual({
      1: "2026-05-10", 2: "2026-05-11", 3: "2026-05-12", 4: "2026-05-12",
    });
    const planned = items.map((i) => ({ ...i, scheduledDate: plan.get(i.id) ?? i.scheduledDate }));
    expect(overbookedDays(channel({ dailyCap: 2 }), planned, NOW).size).toBe(0);
    expect(autoPlan(channel({ dailyCap: 0 }), items, NOW).size).toBe(0);
  });
  it("auto-plan waits for a platform limit to end", () => {
    const plan = autoPlan(channel({ limitedUntil: at("2026-05-12T09:00:00") }), [item("a")], NOW);
    expect(plan.get("a")).toBe("2026-05-12");
  });
  it("flags overbooked days, counting overdue items as today's", () => {
    const items = [item("a", { scheduledDate: "2026-05-08" }), item("b", { scheduledDate: "2026-05-10" })];
    expect([...overbookedDays(channel({ dailyCap: 1 }), items, NOW)]).toEqual([["2026-05-10", 2]]);
  });
  it("reports queues at risk", () => {
    expect(queueRisk(channel(), [], NOW, 3).reasons).toEqual(["Queue is empty"]);
    const some = [item("a"), item("b")];
    expect(queueRisk(channel(), some, NOW, 3)).toMatchObject({ runwayDays: 2, reasons: ["Only 2 days of videos left"] });
    expect(queueRisk(channel(), some, NOW, 2).reasons).toEqual([]);
    expect(queueRisk(channel({ dailyGoal: 0 }), [], NOW, 3).reasons).toEqual([]);
    expect(queueRisk(channel(), [item("a", { scheduledDate: "2026-05-07" })], NOW, 1).reasons).toEqual(["1 overdue (oldest by 3 days)"]);
  });
});

describe("duplicates", () => {
  const list = [
    item("a", { title: "সময়ের দাম" }),
    item("b", { title: "সময\u09BCের দাম!", channelId: "c2" }),
    item("c", { title: "মাটির ঘর" }),
  ];
  it("matches across encodings, own channel first", () => {
    const hits = findDuplicates("সময়ের  দাম", list, { channelId: "c1" });
    expect(hits.map((h) => [h.item.id, h.level, h.sameChannel])).toEqual([
      ["a", "exact", true],
      ["b", "exact", false],
    ]);
  });
  it("ignores itself and blank titles", () => {
    expect(findDuplicates("মাটির ঘর", list, { excludeId: "c" })).toEqual([]);
    expect(findDuplicates("  ", [item("x", { title: "" })])).toEqual([]);
  });
});
