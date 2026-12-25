"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useMaybeData, useSaveState } from "@/lib/store";
import { SearchDialog } from "./search";
import { dismissToast, useToasts } from "@/lib/toast";
import { NAV, isActive, type NavItem } from "./nav";
import { Bn, Button, Dialog, Icon, IconButton, cx } from "./ui";

/** Shown in the phone's bottom bar; the rest live under "More". */
const PRIMARY = ["/", "/stories", "/queue", "/crosspost"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const data = useMaybeData();
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const [search, setSearch] = useState(false);
  useShortcuts(() => setHelp(true), () => setSearch(true));
  const bottom = NAV.filter((n) => PRIMARY.includes(n.href));

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 rounded-lg bg-accent px-4 py-2 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <Brand />
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => setSearch(true)}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-control/60 bg-ink px-3 text-muted hover:border-control hover:text-text"
          >
            <Icon name="search" />
            <span className="flex-1 text-left">Search</span>
            <Kbd>/</Kbd>
          </button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="space-y-0.5">
            {NAV.map((n) => (
              <li key={n.href}>
                <NavLink item={n} active={isActive(n.href, path)} />
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
          <SaveBadge />
          <Button variant="ghost" small onClick={() => setHelp(true)}>
            Shortcuts
          </Button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface pr-2 lg:hidden">
          <Brand />
          <div className="flex items-center gap-1">
            <SaveBadge />
            <IconButton label="Search" className="size-11" onClick={() => setSearch(true)}>
              <Icon name="search" />
            </IconButton>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pt-8 lg:pb-16">
          {data ? (
            <Suspense fallback={<Loading />}>{children}</Suspense>
          ) : (
            <Loading />
          )}
        </main>
      </div>

      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="flex">
          {bottom.map((n) => {
            const active = isActive(n.href, path);
            return (
              <li key={n.href} className="flex-1">
                <Link href={n.href} aria-current={active ? "page" : undefined} className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs", active ? "text-accent" : "text-muted")}>
                  <Icon name={n.icon} />
                  {n.en}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs text-muted">
              <Icon name="menu" />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={menu} onClose={() => setMenu(false)} title="All pages">
        <ul className="grid gap-1 sm:grid-cols-2">
          {NAV.map((n) => (
            <li key={n.href} onClick={() => setMenu(false)}>
              <NavLink item={n} active={isActive(n.href, path)} />
            </li>
          ))}
        </ul>
      </Dialog>
      <Dialog open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <ShortcutList />
      </Dialog>
      {data && <SearchDialog open={search} onClose={() => setSearch(false)} />}
      <Toaster />
    </div>
  );
}

function Brand() {
  return (
    <Link href={NAV[0].href} className="flex items-center gap-3 px-4 py-3 lg:px-5 lg:py-5">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 shrink-0">
        <rect width="32" height="32" rx="8" fill="#f2a93b" />
        <path d="M7 9h18M11 9v14M11 16c4-5 11-3 11 2 0 3-3 5-6 4" fill="none" stroke="#1c1203" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className="font-display text-lg leading-tight font-bold">
        <Bn>বাংলা স্টোরি</Bn> Studio
      </span>
    </Link>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "relative flex min-h-11 items-center gap-3 rounded-lg px-3 transition-colors",
        active ? "text-text" : "text-muted hover:bg-hover hover:text-text",
      )}
    >
      <Icon name={item.icon} className={cx("size-5", active && "text-accent")} />
      <span className="min-w-0">
        <Bn className="font-medium">{item.bn}</Bn> <span className="text-sm opacity-80">{item.en}</span>
      </span>
      {active && <span aria-hidden="true" className="stitch absolute right-3 bottom-1 left-11 h-0.5 text-accent" />}
    </Link>
  );
}

function SaveBadge() {
  const state = useSaveState();
  const text = { saved: "Saved", saving: "Saving…", error: "Not saved" }[state];
  return (
    <span role="status" className={cx("inline-flex items-center gap-1.5 text-sm", state === "error" ? "text-bad" : "text-muted")}>
      <Icon name={state === "error" ? "warn" : state === "saving" ? "clock" : "check"} className="size-4" />
      {text}
    </span>
  );
}

function Loading() {
  return (
    <div role="status" className="py-24 text-center text-muted">
      Opening your studio…
    </div>
  );
}

function Toaster() {
  const toasts = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-40 flex flex-col items-center gap-2 lg:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            "pointer-events-auto flex max-w-lg items-center gap-3 rounded-xl border bg-raised py-2 pr-2 pl-4 shadow-xl",
            t.tone === "error" ? "border-bad" : "border-control/60",
          )}
        >
          {t.tone === "error" && <Icon name="warn" className="size-5 text-bad" />}
          <span className="min-w-0">{t.message}</span>
          {t.action && (
            <Button
              small
              onClick={() => {
                t.action?.run();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </Button>
          )}
          <IconButton label="Dismiss" onClick={() => dismissToast(t.id)}>
            <Icon name="close" className="size-4" />
          </IconButton>
        </div>
      ))}
    </div>
  );
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** "/" or Ctrl/Cmd+K searches, "g" then a letter jumps to a page, "?" lists the shortcuts. */
function useShortcuts(openHelp: () => void, openSearch: () => void) {
  const router = useRouter();
  const armedAt = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || document.querySelector("dialog[open]")) return;
      if (e.key === "?") {
        e.preventDefault();
        openHelp();
      } else if (e.key === "/") {
        e.preventDefault();
        openSearch();
      } else if (Date.now() - armedAt.current < 1200) {
        armedAt.current = 0;
        const hit = NAV.find((n) => n.key === e.key.toLowerCase());
        if (hit) {
          e.preventDefault();
          router.push(hit.href);
        }
      } else if (e.key === "g") {
        armedAt.current = Date.now();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-md border border-control/60 bg-ink px-2 py-0.5 font-sans text-sm">{children}</kbd>;
}

function ShortcutList() {
  const row = "flex items-center justify-between gap-4 border-b border-line py-2 last:border-0";
  return (
    <ul>
      <li className={row}>
        This list <Kbd>?</Kbd>
      </li>
      <li className={row}>
        Search
        <span className="flex items-center gap-1.5">
          <Kbd>/</Kbd> or <Kbd>Ctrl K</Kbd>
        </span>
      </li>
      <li className={row}>
        Move a scene up or down <Kbd>Alt ↑ ↓</Kbd>
      </li>
      {NAV.map((n) => (
        <li key={n.href} className={row}>
          Go to {n.en}
          <span className="flex items-center gap-1.5">
            <Kbd>g</Kbd> then <Kbd>{n.key}</Kbd>
          </span>
        </li>
      ))}
    </ul>
  );
}
