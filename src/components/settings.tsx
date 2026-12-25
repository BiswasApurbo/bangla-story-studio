"use client";

import { useRef, useState } from "react";
import { hasDemo, removeDemo } from "@/lib/actions";
import { mergeBackup, parseBackup, wipe, type ParsedBackup } from "@/lib/backup";
import { downloadBackup } from "@/lib/backup-file";
import { parseHashtags } from "@/lib/crosspost";
import { demoData } from "@/lib/demo";
import { estimateSeconds } from "@/lib/duration";
import { useNow } from "@/lib/now";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/schema";
import { clearRescue, readRescue, update, updateWithUndo, useData } from "@/lib/store";
import { formatDateTime, formatDuration } from "@/lib/time";
import { toast } from "@/lib/toast";
import { Bn, Button, ConfirmDialog, Dialog, Icon, NumberField, PageHeader, TextArea, downloadFile } from "./ui";

const SAMPLE =
  "ভোরের আলো তখনো উঠোনে নামেনি। দাদি চুপচাপ মাটির চুলায় খড় গুঁজে দিলেন, আর আমি কুয়োর পাড়ে বসে ঠান্ডা জলে হাত ডুবিয়ে রাখলাম। দূরে একটা নৌকা ঘাটে ভিড়ছিল। কেউ একজন আমার নাম ধরে ডাকল। আমি উঠে দাঁড়ালাম, কিন্তু উত্তর দিলাম না।";

const COUNT_LABEL = {
  channels: "channels", stories: "stories", characters: "characters", locations: "locations", symbols: "symbolic objects",
  thumbnails: "thumbnails", queue: "uploads", crossPosts: "cross-posts", analytics: "analytics entries",
} as const;

export function SettingsPage() {
  const { settings: s } = useData();
  const set = (patch: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  return (
    <>
      <PageHeader bn="সেটিংস" title="Settings" intro="Changes save as you type and apply everywhere at once." />
      <div className="max-w-3xl space-y-10">
        <Section title="Narration speed" bn="বলার গতি">
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Bangla words per minute" hint="Slow and emotional is about 110. Brisk is about 150." min={40} max={400} value={s.wpm} onValue={(wpm) => set({ wpm })} />
            <NumberField label="Pause after each sentence (seconds)" min={0} max={5} step={0.1} value={s.sentencePause} onValue={(sentencePause) => set({ sentencePause })} />
          </div>
          <SpeedTest wpm={s.wpm} pause={s.sentencePause} onMeasured={(wpm) => set({ wpm })} />
        </Section>

        <Section title="Uploads" bn="আপলোড">
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Daily cap for new channels" max={100} value={s.defaultCap} onValue={(defaultCap) => set({ defaultCap })} />
            <NumberField label="Cooldown for new channels (minutes)" max={1440} value={s.defaultCooldown} onValue={(defaultCooldown) => set({ defaultCooldown })} />
            <NumberField label="Warn when a queue has fewer days than" min={1} max={60} value={s.riskDays} onValue={(riskDays) => set({ riskDays })} />
            <NumberField label="Remind me to back up after (days)" min={1} max={90} value={s.backupReminderDays} onValue={(backupReminderDays) => set({ backupReminderDays })} />
          </div>
        </Section>

        <Section title="Cross-posting" bn="ক্রস-পোস্ট">
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Hours a video counts as fresh" min={1} max={720} value={s.freshHours} onValue={(freshHours) => set({ freshHours })} />
            <NumberField label="Caption limit (characters)" min={50} max={10000} value={s.captionLimit} onValue={(captionLimit) => set({ captionLimit })} />
          </div>
          <HashtagField value={s.defaultHashtags} onValue={(defaultHashtags) => set({ defaultHashtags })} />
        </Section>

        <DataSection />

        <Section title="Reset settings" bn="শুরুর সেটিংস">
          <Button
            onClick={() =>
              updateWithUndo("Settings reset", (d) => ({ ...d, settings: { ...DEFAULT_SETTINGS, lastExportAt: d.settings.lastExportAt } }))
            }
          >
            Use the original settings
          </Button>
        </Section>
      </div>
    </>
  );
}

function Section({ title, bn, children }: { title: string; bn: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-line pt-6 first:border-0 first:pt-0">
      <h2 className="text-xl">
        <Bn>{bn}</Bn> <span className="text-base font-medium text-muted">{title}</span>
      </h2>
      {children}
    </section>
  );
}

/** Reading a passage aloud beats guessing a number. */
function SpeedTest({ wpm, pause, onMeasured }: { wpm: number; pause: number; onMeasured: (wpm: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [result, setResult] = useState<number | null>(null);
  const stop = () => {
    if (startedAt === null) return;
    const seconds = (Date.now() - startedAt) / 1000;
    setStartedAt(null);
    // Invert the app's own estimate, so the measured speed predicts this same time.
    const sentences = estimateSeconds(SAMPLE, { wpm: 1e9, sentencePause: 1 });
    const words = estimateSeconds(SAMPLE, { wpm: 60, sentencePause: 0 });
    const speaking = seconds - sentences * pause;
    const value = speaking > 0 ? Math.round((words / speaking) * 60) : 0;
    if (value < 40 || value > 400) {
      setResult(null);
      toast("That was too fast or too slow to measure. Read the whole passage aloud.", { tone: "error" });
    } else setResult(value);
  };
  return (
    <details className="rounded-xl border border-line px-4">
      <summary className="min-h-11 py-2.5 font-medium">Measure your own speed</summary>
      <div className="space-y-3 pb-4">
        <p className="text-sm text-muted">Press start, read this aloud in your story voice, then press stop.</p>
        <p lang="bn" className="font-story text-lg">{SAMPLE}</p>
        <div className="flex flex-wrap items-center gap-3">
          {startedAt === null ? (
            <Button
              onClick={() => {
                setResult(null);
                setStartedAt(Date.now());
              }}
            >
              <Icon name="clock" /> Start
            </Button>
          ) : (
            <Button variant="primary" onClick={stop}>Stop</Button>
          )}
          <span role="status" className="text-muted">
            {startedAt !== null
              ? "Listening to the clock…"
              : result !== null
                ? `You read at ${result} words per minute.`
                : `At ${wpm} words per minute this takes ${formatDuration(estimateSeconds(SAMPLE, { wpm, sentencePause: pause }))}.`}
          </span>
          {result !== null && result !== wpm && (
            <Button
              variant="primary"
              small
              onClick={() => {
                onMeasured(result);
                toast(`Narration speed set to ${result}`);
              }}
            >
              Use {result}
            </Button>
          )}
        </div>
      </div>
    </details>
  );
}

function HashtagField({ value, onValue }: { value: string[]; onValue: (v: string[]) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <TextArea
      label="Default hashtags"
      hint="Separate with commas. Bangla works. New captions start with these."
      rows={2}
      value={draft ?? value.join(", ")}
      onValue={(v) => {
        setDraft(v);
        onValue(parseHashtags(v));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

function DataSection() {
  const d = useData();
  const now = useNow();
  const file = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<Extract<ParsedBackup, { ok: true }> | null>(null);
  const [erase, setErase] = useState(false);
  const [rescue, setRescue] = useState(() => readRescue());
  const demo = hasDemo(d);

  const read = async (f: File | undefined) => {
    if (!f) return;
    const parsed = parseBackup(await f.text());
    if (parsed.ok) setIncoming(parsed);
    else toast(parsed.error, { tone: "error" });
  };

  return (
    <Section title="Your data" bn="তোমার তথ্য">
      <p className="max-w-[65ch] text-muted">
        Everything lives in this browser only. Clearing site data deletes it, so export a backup often and use it to move to another device.
      </p>
      <p>
        Last backup: <span className="font-medium">{d.settings.lastExportAt ? formatDateTime(d.settings.lastExportAt) : "never"}</span>
      </p>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Backup file"
        onChange={(e) => {
          void read(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={() => {
            downloadBackup();
            toast("Backup saved to your downloads");
          }}
        >
          <Icon name="download" /> Export all data
        </Button>
        <Button onClick={() => file.current?.click()}>
          <Icon name="upload" /> Import a backup
        </Button>
      </div>

      {rescue !== null && (
        <div className="rounded-xl border border-bad/60 p-4">
          <p className="font-medium">Some saved data could not be read earlier.</p>
          <p className="mb-3 text-sm text-muted">Download the raw copy before you remove it.</p>
          <div className="flex flex-wrap gap-2">
            <Button small onClick={() => downloadFile("bangla-story-studio-raw.txt", rescue)}>Download raw copy</Button>
            <Button
              small
              variant="ghost"
              onClick={() => {
                clearRescue();
                setRescue(null);
              }}
            >
              Remove it
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        {demo ? (
          <Button onClick={() => updateWithUndo("Demo content removed", removeDemo)}>Remove demo content</Button>
        ) : (
          <Button onClick={() => updateWithUndo("Demo content added", (x) => mergeBackup(x, demoData(now)))}>Add demo content</Button>
        )}
        <Button variant="danger" onClick={() => setErase(true)}>
          <Icon name="trash" /> Erase everything
        </Button>
      </div>

      <Dialog open={incoming !== null} onClose={() => setIncoming(null)} title="Import this backup?">
        {incoming && (
          <>
            <p className="mb-2 text-muted">{incoming.exportedAt ? `Saved ${formatDateTime(incoming.exportedAt)}.` : "No date in the file."} It contains:</p>
            <ul className="mb-3 columns-2 text-sm">
              {(Object.keys(COUNT_LABEL) as (keyof typeof COUNT_LABEL)[]).map((k) => (
                <li key={k}><span className="font-semibold tabular-nums">{incoming.counts[k]}</span> {COUNT_LABEL[k]}</li>
              ))}
            </ul>
            {incoming.dropped > 0 && <p className="mb-3 text-warn">{incoming.dropped} damaged or orphaned records will be left out.</p>}
            <p className="text-sm text-muted">
              Add keeps your work and updates matching items. Replace swaps everything, settings included. You can undo either one right after.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button onClick={() => setIncoming(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  updateWithUndo("Backup restored", () => incoming.data);
                  setIncoming(null);
                }}
              >
                Replace everything
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  updateWithUndo("Backup added", (x) => mergeBackup(x, incoming.data));
                  setIncoming(null);
                }}
              >
                Add to my data
              </Button>
            </div>
          </>
        )}
      </Dialog>

      <ConfirmDialog
        open={erase}
        onClose={() => setErase(false)}
        title="Erase everything?"
        confirmLabel="Erase everything"
        onConfirm={() => updateWithUndo("Everything erased", wipe)}
      >
        <p>All channels, stories, uploads and numbers will be removed from this browser. Export a backup first if you may want them later.</p>
      </ConfirmDialog>
    </Section>
  );
}
