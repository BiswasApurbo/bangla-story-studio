"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useId, useState } from "react";
import { search } from "@/lib/search";
import { useData } from "@/lib/store";
import { Badge, Bn, Dialog, cx, inputClass } from "./ui";

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Search everything" wide>
      <SearchBox onClose={onClose} />
    </Dialog>
  );
}

function SearchBox({ onClose }: { onClose: () => void }) {
  const data = useData();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const deferred = useDeferredValue(query);
  const hits = search(data, deferred);
  const listId = useId();
  const active = Math.min(at, hits.length - 1);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div>
      <input
        data-autofocus
        type="search"
        role="combobox"
        aria-label="Search stories, scenes, characters, uploads and more"
        aria-expanded={hits.length > 0}
        aria-controls={listId}
        aria-activedescendant={hits[active] ? `${listId}-${active}` : undefined}
        placeholder="বাংলা বা English"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          // While a Bangla keyboard is composing, arrows and Enter belong to it.
          if (e.nativeEvent.isComposing || hits.length === 0) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next = (active + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
            setAt(next);
            document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(hits[active].href);
          }
        }}
        className={cx(inputClass, "text-lg")}
      />
      <ul id={listId} role="listbox" aria-label="Results" className="mt-3 max-h-[55dvh] overflow-y-auto">
        {hits.map((h, i) => (
          <li
            key={`${h.type}-${h.id}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onClick={() => go(h.href)}
            onPointerMove={() => i !== active && setAt(i)}
            className={cx("flex cursor-pointer items-start justify-between gap-4 rounded-lg px-3 py-2", i === active && "bg-hover")}
          >
            <span className="min-w-0">
              <Bn className="block font-medium break-words">{h.title}</Bn>
              {h.snippet && <Bn className="block text-sm break-words text-muted">{h.snippet}</Bn>}
            </span>
            <Badge>{h.type}</Badge>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-2 text-sm text-muted">
        {deferred.trim() === ""
          ? "Finds titles, narration, dialogue, notes and names."
          : hits.length === 0
            ? "Nothing found. Try fewer words or another spelling."
            : `${hits.length} ${hits.length === 1 ? "result" : "results"}. Use the arrow keys and Enter.`}
      </p>
    </div>
  );
}
