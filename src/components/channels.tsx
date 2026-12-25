"use client";

import { useState } from "react";
import { addItem, deleteChannel, nextColorSlot, patchItem } from "@/lib/actions";
import { newId } from "@/lib/ids";
import { useNow } from "@/lib/now";
import { capStatus, queueRisk } from "@/lib/queue";
import { CHANNEL_TYPES, type Channel, type ChannelType } from "@/lib/schema";
import { getData, update, updateWithUndo, useData } from "@/lib/store";
import { toast } from "@/lib/toast";
import { CapBadge, CapMeter, LimitButton } from "./cap";
import {
  Badge, Bn, Button, Checkbox, ConfirmDialog, DemoBadge, Dialog, EmptyState, Icon, IconButton, NumberField, PageHeader, Panel,
  SelectField, TextArea, TextField,
} from "./ui";

export const TYPE_LABEL: Record<ChannelType, string> = {
  kids: "Kids · শিশু",
  story: "Story · গল্প",
  other: "Other · অন্যান্য",
};

function blankChannel(): Channel {
  const d = getData();
  return {
    id: newId("ch"), name: "", handle: "", tiktokHandle: "", type: "story", madeForKidsDefault: false,
    dailyCap: d.settings.defaultCap, dailyGoal: 1, cooldownMinutes: d.settings.defaultCooldown, limitedUntil: null,
    crossPost: true, colorSlot: nextColorSlot(d.channels), notes: "", demo: false, createdAt: new Date().toISOString(),
  };
}

export function Channels() {
  const d = useData();
  const now = useNow();
  const [editing, setEditing] = useState<Channel | null>(null);
  const [deleting, setDeleting] = useState<Channel | null>(null);
  const isNew = editing !== null && !d.channels.some((c) => c.id === editing.id);

  const save = (c: Channel) => {
    update((x) => (isNew ? addItem(x, "channels", c) : patchItem(x, "channels", c.id, c)));
    toast(isNew ? "Channel added" : "Channel saved");
    setEditing(null);
  };

  return (
    <>
      <PageHeader
        bn="চ্যানেল"
        title="Channels"
        intro="Each channel keeps its own upload cap, cooldown and made-for-kids default."
        actions={
          <Button variant="primary" onClick={() => setEditing(blankChannel())}>
            <Icon name="plus" /> Add channel
          </Button>
        }
      />

      {d.channels.length === 0 ? (
        <EmptyState title="No channels yet" action={<Button variant="primary" onClick={() => setEditing(blankChannel())}>Add your first channel</Button>}>
          Add the YouTube channel you upload to. Its queue and cap counter appear here.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {d.channels.map((c) => {
            const items = d.queue.filter((q) => q.channelId === c.id);
            const status = capStatus(c, items, now);
            const queued = items.filter((q) => q.status === "queued");
            const mains = queued.filter((q) => q.kind === "main").length;
            const risk = queueRisk(c, items, now, d.settings.riskDays);
            return (
              <li key={c.id} id={c.id} className="rounded-xl">
                <Panel className="flex h-full flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-2 size-3 shrink-0 rounded-full" style={{ background: `var(--series-${c.colorSlot})` }} />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-xl break-words"><Bn>{c.name || "Unnamed channel"}</Bn></h2>
                      <p className="text-sm break-words text-muted">
                        {c.handle || "No YouTube handle"}
                        {c.tiktokHandle && <span className="block">TikTok {c.tiktokHandle}</span>}
                      </p>
                    </div>
                    <DemoBadge show={c.demo} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge>{TYPE_LABEL[c.type]}</Badge>
                    {c.madeForKidsDefault && <Badge tone="accent">Made for kids</Badge>}
                    <CapBadge status={status} />
                  </div>
                  <CapMeter status={status} />
                  <p>
                    <span className="font-semibold tabular-nums">{queued.length}</span> queued
                    <span className="text-muted"> ({mains} main, {queued.length - mains} Shorts)</span>
                  </p>
                  {risk.reasons.length > 0 && (
                    <ul className="space-y-1 text-sm text-warn">
                      {risk.reasons.map((r) => (
                        <li key={r} className="flex items-start gap-2"><Icon name="warn" className="mt-0.5 size-4" /> {r}</li>
                      ))}
                    </ul>
                  )}
                  {c.notes && <p className="text-sm break-words text-muted">{c.notes}</p>}
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
                    <Button small onClick={() => setEditing(c)}><Icon name="edit" className="size-4" /> Edit</Button>
                    <LimitButton channel={c} limited={status.state === "limited"} />
                    <IconButton label={`Delete ${c.name || "channel"}`} className="ml-auto" onClick={() => setDeleting(c)}>
                      <Icon name="trash" />
                    </IconButton>
                  </div>
                </Panel>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={isNew ? "Add channel" : "Edit channel"}>
        {editing && <ChannelForm key={editing.id} initial={editing} onSave={save} onCancel={() => setEditing(null)} />}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete “${deleting?.name || "Unnamed channel"}”?`}
        confirmLabel="Delete channel"
        onConfirm={() => deleting && updateWithUndo("Channel deleted", (x) => deleteChannel(x, deleting.id))}
      >
        <p>
          This also deletes its {d.queue.filter((q) => q.channelId === deleting?.id).length} uploads and the numbers you
          logged for them. Stories stay, without a channel. You can undo right after.
        </p>
      </ConfirmDialog>
    </>
  );
}

function ChannelForm({ initial, onSave, onCancel }: { initial: Channel; onSave: (c: Channel) => void; onCancel: () => void }) {
  const [c, setC] = useState(initial);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Channel>) => setC((x) => ({ ...x, ...patch }));
  const nameError = tried && c.name.trim() === "" ? "Give the channel a name." : null;
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (c.name.trim() === "") return;
        onSave(c);
      }}
    >
      <TextField className="sm:col-span-2" label="Name · নাম" value={c.name} onValue={(name) => set({ name })} error={nameError} autoFocus required />
      <TextField label="YouTube handle" placeholder="@handle" value={c.handle} onValue={(handle) => set({ handle })} />
      <TextField label="TikTok handle" placeholder="@handle" value={c.tiktokHandle} onValue={(tiktokHandle) => set({ tiktokHandle })} />
      <SelectField
        className="sm:col-span-2"
        label="Type · ধরন"
        value={c.type}
        options={CHANNEL_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
        // A kids channel is made for kids unless you say otherwise.
        onValue={(type) => set(type === "kids" && c.type !== "kids" ? { type, madeForKidsDefault: true } : { type })}
      />
      <NumberField label="Daily upload cap" hint="The most you allow in one day." max={100} value={c.dailyCap} onValue={(dailyCap) => set({ dailyCap })} />
      <NumberField label="Daily goal" hint="Used to see when the queue runs dry." max={100} value={c.dailyGoal} onValue={(dailyGoal) => set({ dailyGoal })} />
      <NumberField className="sm:col-span-2" label="Cooldown between uploads (minutes)" max={1440} value={c.cooldownMinutes} onValue={(cooldownMinutes) => set({ cooldownMinutes })} />
      <div className="sm:col-span-2">
        <Checkbox label="New uploads are made for kids" checked={c.madeForKidsDefault} onValue={(madeForKidsDefault) => set({ madeForKidsDefault })} />
        <Checkbox label="Cross-post to TikTok" hint="Off hides this channel's videos from the cross-post list." checked={c.crossPost} onValue={(crossPost) => set({ crossPost })} />
      </div>
      <TextArea className="sm:col-span-2" label="Notes" rows={2} value={c.notes} onValue={(notes) => set({ notes })} />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary">Save channel</Button>
      </div>
    </form>
  );
}
