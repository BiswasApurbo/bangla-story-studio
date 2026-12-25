"use client";

import { useSyncExternalStore } from "react";
import { undoChange } from "./actions";
import { parseData } from "./backup";
import { demoData } from "./demo";
import type { AppData } from "./schema";
import { toast } from "./toast";

export const STORAGE_KEY = "bangla-story-studio:data";
const RESCUE_KEY = "bangla-story-studio:rescue";
const SAVE_DELAY = 250;

export type SaveState = "saved" | "saving" | "error";

let data: AppData | null = null;
let saveState: SaveState = "saved";
let timer: ReturnType<typeof setTimeout> | null = null;
let wired = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function load(): AppData {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      // First visit: store the demo straight away so its dates stay fixed.
      const demo = demoData(new Date());
      localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
      return demo;
    }
    const parsed: unknown = JSON.parse(raw);
    const { data: clean, dropped } = parseData(parsed);
    if (dropped > 0) {
      localStorage.setItem(RESCUE_KEY, raw);
      queueMicrotask(() =>
        toast(`${dropped} damaged ${dropped === 1 ? "record was" : "records were"} skipped. A raw copy is kept in Settings.`, { tone: "error" }),
      );
    }
    return clean;
  } catch {
    // Unreadable storage must never be overwritten silently: keep the raw text.
    try {
      if (raw !== null) localStorage.setItem(RESCUE_KEY, raw);
    } catch {}
    queueMicrotask(() =>
      toast(
        raw === null
          ? "This browser is blocking storage, so changes will not be saved."
          : "Saved data could not be read. A raw copy is kept in Settings.",
        { tone: "error" },
      ),
    );
    if (raw === null) saveState = "error";
    return demoData(new Date());
  }
}

function write() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!data) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    saveState = "saved";
  } catch {
    if (saveState !== "error") {
      toast("Could not save: browser storage is full or blocked. Export a backup now.", { tone: "error" });
    }
    saveState = "error";
  }
  emit();
}

/** Writes any pending change at once. */
export function flush() {
  if (timer) write();
}

function wire() {
  if (wired) return;
  wired = true;
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  // Another tab saved: take its version, so two tabs never drift apart.
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY || e.newValue === null) return;
    try {
      if (timer) clearTimeout(timer);
      timer = null;
      data = parseData(JSON.parse(e.newValue)).data;
      saveState = "saved";
      emit();
    } catch {}
  });
}

function subscribe(listener: () => void) {
  wire();
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function getData(): AppData {
  if (data === null) data = load();
  return data;
}

export function update(fn: (d: AppData) => AppData): void {
  const before = getData();
  const next = fn(before);
  if (next === before) return;
  data = next;
  if (saveState !== "error") saveState = "saving";
  if (timer) clearTimeout(timer);
  timer = setTimeout(write, SAVE_DELAY);
  emit();
}

/** For deletes and bulk changes: shows a message with an Undo button. */
export function updateWithUndo(message: string, fn: (d: AppData) => AppData): void {
  const before = getData();
  update(fn);
  const after = getData();
  if (after === before) return;
  toast(message, { action: { label: "Undo", run: () => update((cur) => undoChange(cur, before, after)) } });
}

export function readRescue(): string | null {
  try {
    return localStorage.getItem(RESCUE_KEY);
  } catch {
    return null;
  }
}

export function clearRescue() {
  try {
    localStorage.removeItem(RESCUE_KEY);
  } catch {}
}

/** Null on the server and during hydration; pages render inside <AppShell>, which waits for data. */
export function useMaybeData(): AppData | null {
  return useSyncExternalStore(subscribe, getData, () => null);
}

export function useData(): AppData {
  const d = useMaybeData();
  if (!d) throw new Error("useData must be used inside AppShell");
  return d;
}

export function useSaveState(): SaveState {
  return useSyncExternalStore(subscribe, () => saveState, () => "saved" as const);
}
