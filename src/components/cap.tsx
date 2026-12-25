"use client";

import type { Channel } from "@/lib/schema";
import type { CapStatus } from "@/lib/queue";
import { update } from "@/lib/store";
import { patchItem } from "@/lib/actions";
import { dateKey, formatDateTime } from "@/lib/time";
import { toast } from "@/lib/toast";
import { Badge, Button, StitchMeter } from "./ui";

export function CapBadge({ status }: { status: CapStatus }) {
  const until = status.nextAt
    ? ` until ${dateKey(status.nextAt) === dateKey(new Date()) ? time(status.nextAt) : formatDateTime(status.nextAt.toISOString())}`
    : "";
  if (status.state === "limited") return <Badge tone="bad">Platform limit{until}</Badge>;
  if (status.state === "capped") return <Badge tone="warn">{status.cap === 0 ? "Uploads off (cap 0)" : "Daily cap reached"}</Badge>;
  if (status.state === "cooldown") return <Badge tone="info">Cooldown{until}</Badge>;
  return <Badge tone="good">Ready to upload</Badge>;
}

function time(d: Date) {
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function CapMeter({ status }: { status: CapStatus }) {
  return (
    <div>
      <p className="mb-1.5 text-sm text-muted">
        <span className="font-semibold text-text tabular-nums">
          {status.used} of {status.cap}
        </span>{" "}
        uploads used today
      </p>
      <StitchMeter
        label="Uploads used today"
        value={status.used}
        max={status.cap}
        tone={status.used >= status.cap ? "warn" : "accent"}
      />
    </div>
  );
}

/** Records that YouTube itself refused an upload, which no counter can know. */
export function LimitButton({ channel, limited }: { channel: Channel; limited: boolean }) {
  const set = (limitedUntil: string | null) =>
    update((d) => patchItem(d, "channels", channel.id, { limitedUntil }));
  return limited ? (
    <Button small onClick={() => set(null)}>
      Clear limit
    </Button>
  ) : (
    <Button
      small
      variant="ghost"
      title="Use this when YouTube says the upload limit is reached"
      onClick={() => {
        set(new Date(Date.now() + 24 * 3_600_000).toISOString());
        toast("Uploads paused on this channel for 24 hours.");
      }}
    >
      Hit YouTube limit
    </Button>
  );
}
