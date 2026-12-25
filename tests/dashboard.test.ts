import { expect, it } from "vitest";
import { channelsToday, daysSinceBackup, queuesAtRisk, storiesByStage } from "@/lib/dashboard";
import { demoData } from "@/lib/demo";
import { NOW, at, channel, data, item } from "./helpers";

it("plans each channel separately", () => {
  const d = data({
    channels: [channel(), channel({ id: "c2", dailyCap: 1 })],
    queue: [item("a"), item("b", { channelId: "c2" }), item("c", { channelId: "c2" })],
  });
  expect(channelsToday(d, NOW).map((r) => r.plan.map((p) => p.id))).toEqual([["a"], ["b"]]);
});

it("lists the emptiest queues first and leaves healthy ones out", () => {
  const d = data({
    channels: [channel({ id: "ok" }), channel({ id: "low" }), channel({ id: "empty" })],
    queue: [...["1", "2", "3"].map((n) => item(n, { channelId: "ok" })), item("x", { channelId: "low" })],
  });
  expect(queuesAtRisk(channelsToday(d, NOW)).map((r) => r.channel.id)).toEqual(["empty", "low"]);
});

it("groups stories by stage in pipeline order", () => {
  const groups = storiesByStage(demoData(NOW).stories);
  expect(groups.map((g) => g.stage)).toEqual(["idea", "beats", "scenes", "production", "ready", "published"]);
  expect(groups.map((g) => g.stories.length)).toEqual([1, 1, 0, 0, 0, 0]);
});

it("ages the last backup", () => {
  expect(daysSinceBackup(null, NOW)).toBeNull();
  expect(daysSinceBackup(at("2026-05-08T11:00:00"), NOW)).toBe(2);
});
