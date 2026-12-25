"use client";

import { useState } from "react";
import { TextField } from "../ui";

/**
 * A text box over a parsed value. Unreadable text stays visible with its error
 * instead of being saved or silently thrown away.
 */
export function DraftField<T>({
  shown, parse, onCommit, invalid, commitWhileTyping = () => true, error, ...props
}: Omit<React.ComponentProps<typeof TextField>, "value" | "onValue" | "onBlur" | "onKeyDown"> & {
  /** The stored value as text. */
  shown: string;
  /** Undefined means "cannot be read". */
  parse: (text: string) => T | undefined;
  onCommit: (value: T) => void;
  invalid: string;
  commitWhileTyping?: (text: string) => boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const bad = draft !== null && parse(draft) === undefined;
  const finish = () => {
    if (draft === null) return;
    const value = parse(draft);
    if (value === undefined) return;
    onCommit(value);
    setDraft(null);
  };
  return (
    <TextField
      {...props}
      value={draft ?? shown}
      error={bad ? invalid : error}
      onValue={(text) => {
        setDraft(text);
        const value = parse(text);
        if (value !== undefined && commitWhileTyping(text)) onCommit(value);
      }}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish();
      }}
    />
  );
}
