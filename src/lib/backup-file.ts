"use client";

import { downloadFile } from "@/components/ui";
import { exportBackup } from "./backup";
import { getData, update } from "./store";
import { dateKey } from "./time";

export function downloadBackup() {
  const now = new Date();
  const next = { ...getData(), settings: { ...getData().settings, lastExportAt: now.toISOString() } };
  downloadFile(`bangla-story-studio-${dateKey(now)}.json`, exportBackup(next, now), "application/json");
  update(() => next);
}
