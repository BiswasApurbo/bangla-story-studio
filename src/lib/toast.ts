"use client";

import { useSyncExternalStore } from "react";

export interface Toast {
  id: number;
  message: string;
  tone: "info" | "error";
  action?: { label: string; run: () => void };
}

let toasts: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const EMPTY: Toast[] = [];

function set(list: Toast[]) {
  toasts = list;
  for (const l of listeners) l();
}

export function dismissToast(id: number) {
  set(toasts.filter((t) => t.id !== id));
}

export function toast(message: string, opts: { tone?: Toast["tone"]; action?: Toast["action"] } = {}) {
  const id = next++;
  set([...toasts.slice(-2), { id, message, tone: opts.tone ?? "info", action: opts.action }]);
  setTimeout(() => dismissToast(id), opts.action || opts.tone === "error" ? 9000 : 3500);
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => toasts,
    () => EMPTY,
  );
}
