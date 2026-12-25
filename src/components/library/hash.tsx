"use client";

import { useEffect, useSyncExternalStore } from "react";

/** The router changes the hash with pushState, which only the Navigation API reports. */
function subscribe(onChange: () => void) {
  // Deferred: the router writes the URL while React is still committing.
  const later = () => void setTimeout(onChange, 0);
  const nav = (window as { navigation?: EventTarget }).navigation;
  nav?.addEventListener("currententrychange", later);
  window.addEventListener("hashchange", later);
  window.addEventListener("popstate", later);
  return () => {
    nav?.removeEventListener("currententrychange", later);
    window.removeEventListener("hashchange", later);
    window.removeEventListener("popstate", later);
  };
}

function readHash(): string {
  const raw = window.location.hash.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Id in the URL hash. Scrolls to that element once it is on the page. */
export function useHashTarget(): string {
  const id = useSyncExternalStore(subscribe, readHash, () => "");
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return id;
}

export const FOUND = "animate-[found_2.4s_ease-out]";
