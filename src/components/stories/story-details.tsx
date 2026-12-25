"use client";

import type { Settings, Story } from "@/lib/schema";
import { toLatinDigits } from "@/lib/text";
import { formatDuration, parseDuration } from "@/lib/time";
import { TextArea } from "../ui";
import { DraftField } from "./draft-field";

const MAX_SECONDS = 14400;

function readLength(text: string): number | undefined {
  const n = parseDuration(text);
  return n === null || n > MAX_SECONDS ? undefined : n;
}

/** Null clears the override; undefined is unreadable. */
function readSpeed(text: string): number | null | undefined {
  const latin = toLatinDigits(text).trim();
  if (latin === "") return null;
  const n = Number(latin);
  return Number.isInteger(n) && n >= 40 && n <= 400 ? n : undefined;
}

export function StoryDetails({ story, settings, onChange }: { story: Story; settings: Settings; onChange: (patch: Partial<Story>) => void }) {
  const reversed = story.maxSeconds > 0 && story.maxSeconds < story.minSeconds;
  const length = {
    parse: readLength,
    invalid: "Use minutes and seconds, like 12:00.",
    // "12" could be the start of "12:30", so plain digits wait until you leave the box.
    commitWhileTyping: (text: string) => text.includes(":"),
    inputMode: "text" as const,
    autoComplete: "off",
  };
  return (
    <section aria-labelledby="details-title">
      <h2 id="details-title" className="mb-3 text-xl">Story details</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextArea
          className="sm:col-span-3" label="Logline · এক বাক্যে গল্প" rows={2} value={story.logline}
          onValue={(logline) => onChange({ logline })} hint="Who wants what, and what stands in the way."
        />
        <TextArea
          className="sm:col-span-3" label="Moral line · শেষ কথা" rows={2} value={story.moral}
          onValue={(moral) => onChange({ moral })} hint="The one line a viewer could repeat at home."
        />
        <DraftField {...length} label="Shortest length" shown={formatDuration(story.minSeconds)} hint="Minutes:seconds" onCommit={(minSeconds) => onChange({ minSeconds })} />
        <DraftField
          {...length} label="Longest length" shown={formatDuration(story.maxSeconds)} hint="0:00 means no limit"
          error={reversed ? "This is below the shortest length." : null} onCommit={(maxSeconds) => onChange({ maxSeconds })}
        />
        <DraftField
          label="Narration speed" shown={story.wpmOverride === null ? "" : String(story.wpmOverride)}
          placeholder={String(settings.wpm)} inputMode="numeric" autoComplete="off" parse={readSpeed}
          invalid="Enter 40 to 400, or leave it empty." onCommit={(wpmOverride) => onChange({ wpmOverride })}
          hint={story.wpmOverride === null ? `Words per minute. Using ${settings.wpm} from Settings.` : `Words per minute. Settings has ${settings.wpm}.`}
        />
        <TextArea className="sm:col-span-3" label="Notes · নোট" rows={2} value={story.notes} onValue={(notes) => onChange({ notes })} />
      </div>
    </section>
  );
}
