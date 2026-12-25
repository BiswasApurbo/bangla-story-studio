"use client";

import { useSyncExternalStore } from "react";

/** The current minute, shared by every countdown and "today" on screen. */
let current = Math.floor(Date.now() / 60_000);
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function tick() {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute === current) return;
  current = minute;
  for (const l of listeners) l();
}

/**
 * Re-renders once a minute, so "today", caps and cooldowns roll over on their
 * own. Rounded up to the minute's end, so an upload made seconds ago is never in the future.
 */
export function useNow(): Date {
  const minute = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      timer ??= setInterval(tick, 5_000);
      tick();
      return () => {
        listeners.delete(l);
        if (listeners.size === 0 && timer) {
          clearInterval(timer);
          timer = null;
        }
      };
    },
    () => current,
    () => current,
  );
  return new Date(minute * 60_000 + 59_999);
}
