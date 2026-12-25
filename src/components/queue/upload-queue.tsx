"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { deleteQueueItems, setQueueStatus } from "@/lib/actions";
import { capStatus, type CapStatus } from "@/lib/queue";
import type { QueueItem, VideoKind } from "@/lib/schema";
import { getData, updateWithUndo, useData } from "@/lib/store";
import { formatDateTime } from "@/lib/time";
import {
  Bn, Button, ConfirmDialog, Dialog, EmptyState, Icon, LinkButton, PageHeader, Segmented, SelectField,
} from "../ui";
import { BulkAddForm } from "./bulk-add";
import { ItemForm } from "./item-form";
import { Planner } from "./planner";
import { QueueView } from "./queue-view";
import { focusSoon, plural, titleOf, useHash, type ItemActions } from "./shared";
import { UploadedView } from "./uploaded-view";

type View = "queue" | "planner" | "uploaded";
type Editor = { mode: "new"; storyId: string | null; kind: VideoKind } | { mode: "edit"; id: string };

export function UploadQueue() {
  const d = useData();
  const params = useSearchParams();
  const hash = useHash();
  const [view, setView] = useState<View>("queue");
  const [channelId, setChannelId] = useState("all");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [bulk, setBulk] = useState(false);
  const [blocked, setBlocked] = useState<{ item: QueueItem; to: "uploaded" | "live"; status: CapStatus } | null>(null);

  // A deep link wins over whatever view and filter are on, once per link.
  const [seenHash, setSeenHash] = useState("");
  if (hash !== seenHash) {
    setSeenHash(hash);
    const target = d.queue.find((q) => q.id === hash);
    if (target) {
      setView(target.status === "queued" ? "queue" : "uploaded");
      setChannelId("all");
    }
  }
  useEffect(() => {
    if (hash) document.getElementById(hash)?.scrollIntoView({ block: "center" });
  }, [hash]);

  const request = params.get("new") === "1" ? params.toString() : "";
  const [seenRequest, setSeenRequest] = useState("");
  if (request !== seenRequest) {
    setSeenRequest(request);
    if (request) {
      setEditor({ mode: "new", storyId: params.get("story"), kind: params.get("kind") === "main" ? "main" : "short" });
    }
  }

  const cleanAddress = () => {
    if (window.location.search || window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  };
  const closeEditor = () => {
    setEditor(null);
    if (request) cleanAddress();
  };
  const openNew = () => setEditor({ mode: "new", storyId: null, kind: "short" });

  const channels = d.channels.filter((c) => channelId === "all" || c.id === channelId);
  // The filtered channel may have been deleted in another tab.
  const filter = channelId === "all" || channels.length > 0 ? channelId : "all";
  const visibleChannels = filter === "all" ? d.channels : channels;
  const visible = filter === "all" ? d.queue : d.queue.filter((q) => q.channelId === filter);
  const editing = editor?.mode === "edit" ? d.queue.find((q) => q.id === editor.id) : undefined;

  const apply = (item: QueueItem, status: QueueItem["status"]) => {
    const message = { queued: "Back in the queue", uploaded: "Marked as uploaded", live: "Marked as live" }[status];
    updateWithUndo(message, (x) => setQueueStatus(x, item.id, status));
    if (item.status === "queued") focusSoon(`queue-${item.channelId}`);
    else if (status === "queued") focusSoon("uploaded-heading");
  };

  const actions: ItemActions = {
    edit: (item) => setEditor({ mode: "edit", id: item.id }),
    setStatus: (item, to) => {
      const now = getData();
      const channel = now.channels.find((c) => c.id === item.channelId);
      if (item.status === "queued" && to !== "queued" && channel) {
        const status = capStatus(channel, now.queue.filter((q) => q.channelId === channel.id), new Date());
        if (status.state !== "open") {
          setBlocked({ item, to, status });
          return;
        }
      }
      apply(item, to);
    },
    remove: (item) => {
      const logged = getData().analytics.filter((a) => a.queueItemId === item.id).length;
      updateWithUndo(
        logged > 0 ? `Video deleted, with ${plural(logged, "logged number entry", "logged number entries")}` : "Video deleted",
        (x) => deleteQueueItems(x, new Set([item.id])),
      );
      focusSoon(item.status === "queued" ? `queue-${item.channelId}` : "uploaded-heading");
    },
  };

  return (
    <>
      <PageHeader
        bn="আপলোড কিউ"
        title="Upload queue"
        intro="Main videos go first, then Shorts, oldest first. Each channel counts its own daily cap."
        actions={
          d.channels.length > 0 && (
            <>
              <Button onClick={() => setBulk(true)}>Paste several titles</Button>
              <Button variant="primary" onClick={openNew}>
                <Icon name="plus" /> Add video
              </Button>
            </>
          )
        }
      />

      {d.channels.length === 0 ? (
        <EmptyState title="Add a channel first" action={<LinkButton variant="primary" href="/channels">Go to channels</LinkButton>}>
          Every video in the queue belongs to a channel, which sets its daily cap.
        </EmptyState>
      ) : (
        <>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <Segmented
              label="View"
              value={view}
              onValue={(v) => {
                setView(v);
                cleanAddress();
              }}
              options={[
                { value: "queue", label: "Queue" },
                { value: "planner", label: "Planner" },
                { value: "uploaded", label: "Uploaded" },
              ]}
            />
            <SelectField
              className="w-full sm:w-64"
              label="Channel · চ্যানেল"
              value={filter}
              onValue={setChannelId}
              options={[
                { value: "all", label: "All channels" },
                ...d.channels.map((c) => ({ value: c.id, label: c.name || "Unnamed channel" })),
              ]}
            />
          </div>
          {view === "queue" && <QueueView channels={visibleChannels} actions={actions} hash={hash} onAdd={openNew} />}
          {view === "planner" && <Planner channels={visibleChannels} items={visible} actions={actions} />}
          {view === "uploaded" && <UploadedView items={visible} actions={actions} hash={hash} />}
        </>
      )}

      <Dialog
        open={editor?.mode === "new" || editing !== undefined}
        onClose={closeEditor}
        title={editor?.mode === "edit" ? "Edit video" : "Add video"}
      >
        {editor && (
          <ItemForm
            key={editor.mode === "edit" ? editor.id : `new-${editor.storyId}`}
            item={editing}
            storyId={editor.mode === "new" ? editor.storyId : null}
            kind={editor.mode === "new" ? editor.kind : "short"}
            channelId={filter === "all" ? null : filter}
            onClose={closeEditor}
          />
        )}
      </Dialog>

      <Dialog open={bulk} onClose={() => setBulk(false)} title="Paste several titles">
        <BulkAddForm channelId={filter === "all" ? null : filter} onClose={() => setBulk(false)} />
      </Dialog>

      <ConfirmDialog
        open={blocked !== null}
        variant="primary"
        onClose={() => setBlocked(null)}
        title={blocked ? BLOCKED_TITLE[blocked.status.state] : ""}
        confirmLabel={blocked?.to === "live" ? "Mark live anyway" : "Mark uploaded anyway"}
        onConfirm={() => blocked && apply(blocked.item, blocked.to)}
      >
        {blocked && (
          <>
            <p className="break-words text-text">
              <Bn>{titleOf(blocked.item)}</Bn>
            </p>
            <p className="mt-2">{explain(blocked.status)}</p>
            <p className="mt-2">Go on only if this video is really on YouTube already. It will be counted as an upload today.</p>
          </>
        )}
      </ConfirmDialog>
    </>
  );
}

const BLOCKED_TITLE: Record<CapStatus["state"], string> = {
  open: "",
  capped: "Daily cap reached",
  cooldown: "Cooldown is still running",
  limited: "YouTube limit is on",
};

function explain(status: CapStatus): string {
  const until = status.nextAt ? formatDateTime(status.nextAt.toISOString()) : "";
  if (status.state === "limited") return `You recorded a YouTube upload limit for this channel. It ends ${until}.`;
  if (status.state === "cooldown") return `The next upload on this channel is planned for after ${until}.`;
  if (status.cap === 0) return "Uploads are switched off for this channel: its daily cap is 0.";
  return `This channel has used ${status.used} of ${status.cap} uploads today. The next slot opens ${until}.`;
}
