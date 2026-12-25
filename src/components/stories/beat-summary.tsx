"use client";

import type { Completeness } from "@/lib/beats";
import { rangeState, secondsForWords, type BeatTotals, type Pace } from "@/lib/duration";
import type { Story } from "@/lib/schema";
import { formatDuration } from "@/lib/time";
import { Bn, Icon, StitchMeter, cx } from "../ui";
import { CheckList } from "./check-list";
import { RANGE_TONE, rangeAdvice, rangeText } from "./labels";

interface Props {
  story: Story;
  totals: BeatTotals;
  result: Completeness;
  pace: Pace;
  onJump: (actId: string) => void;
}

export function BeatSummary({ story, totals, result, pace, onJump }: Props) {
  const state = rangeState(totals.seconds, story.minSeconds, story.maxSeconds);
  const toneClass = { none: "text-muted", under: "text-warn", in: "text-good", over: "text-bad" }[state];
  const passed = result.story.filter((c) => c.ok).length;
  return (
    <div className="space-y-5">
      <section aria-labelledby="summary-title" className="space-y-4">
        <h2 id="summary-title" className="sr-only">Summary</h2>
        <div>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted">Narration</span>
            <span className="font-display text-2xl font-bold tabular-nums">{formatDuration(totals.seconds)}</span>
          </p>
          <StitchMeter
            className="my-1.5" value={totals.seconds} max={story.maxSeconds || story.minSeconds || Math.max(1, secondsForWords(totals.targetWords, pace))}
            label="Narration seconds" tone={RANGE_TONE[state]}
          />
          <p className="text-sm text-muted">Range: {rangeText(story.minSeconds, story.maxSeconds)}</p>
          {state !== "none" && <p className={cx("text-sm", toneClass)}>{rangeAdvice(state, totals.seconds, story.minSeconds, story.maxSeconds)}</p>}
        </div>
        <div>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted">Words</span>
            <span className="tabular-nums">
              <span className="font-semibold">{totals.words.toLocaleString("en")}</span>
              <span className="text-muted"> of {totals.targetWords.toLocaleString("en")}</span>
            </span>
          </p>
          <p className="text-sm text-muted">
            The full target takes about {formatDuration(secondsForWords(totals.targetWords, pace))} at {pace.wpm} words a minute.
          </p>
        </div>
        <div>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted">Complete</span>
            <span className="font-semibold tabular-nums">{result.percent}%</span>
          </p>
          <StitchMeter className="my-1.5" value={result.percent} max={100} label="Percent complete" tone={result.percent === 100 ? "good" : "accent"} />
          <p className="text-sm text-muted">{result.done} of {result.total} checks pass</p>
        </div>
      </section>

      <section aria-labelledby="checks-title">
        <h2 id="checks-title" className="mb-2 text-base">
          Story checks <span className="font-sans text-sm font-normal text-muted">{passed} of {result.story.length}</span>
        </h2>
        <CheckList checks={result.story} />
      </section>

      {result.acts.length > 0 && (
        <nav aria-labelledby="nav-title">
          <h2 id="nav-title" className="mb-1 text-base">Acts</h2>
          <ol className="flex flex-wrap gap-1.5 sm:grid sm:grid-cols-2 sm:gap-x-4 sm:gap-y-0 lg:grid-cols-1">
            {result.acts.map(({ act, complete }, i) => (
              <li key={act.id} className="min-w-0">
                <a
                  href={`#${act.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onJump(act.id);
                  }}
                  className="relative flex min-h-10 min-w-12 items-center justify-center gap-2 rounded-lg border border-line px-2 text-sm hover:bg-hover sm:min-h-9 sm:justify-start sm:border-transparent"
                >
                  <span className="w-5 text-right text-muted tabular-nums">{i + 1}</span>
                  {complete ? (
                    <Icon name="check" className="size-4 text-good" />
                  ) : (
                    <span aria-hidden="true" className="mx-0.5 size-3 shrink-0 rounded-full border-2 border-control" />
                  )}
                  <span className="sr-only min-w-0 sm:not-sr-only">
                    <Bn>{act.titleBn || act.titleEn || "Untitled act"}</Bn>
                    <span className="sr-only">{complete ? ", complete" : ", not complete"}</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </div>
  );
}

/** One line that stays under the phone header while writing. */
export function PhoneTotals({ story, totals, result }: Pick<Props, "story" | "totals" | "result">) {
  const state = rangeState(totals.seconds, story.minSeconds, story.maxSeconds);
  return (
    <div className="sticky top-14 z-20 -mx-4 mb-6 flex justify-between gap-3 border-b border-line bg-surface px-4 py-2 text-sm tabular-nums sm:-mx-6 sm:px-6 lg:hidden">
      <span>
        {totals.words.toLocaleString("en")}<span className="text-muted"> / {totals.targetWords.toLocaleString("en")} words</span>
      </span>
      <span className={cx({ none: "", under: "text-warn", in: "text-good", over: "text-bad" }[state])}>
        {formatDuration(totals.seconds)}
        <span className="sr-only">, {rangeAdvice(state, totals.seconds, story.minSeconds, story.maxSeconds)}</span>
      </span>
      <span>{result.percent}%<span className="sr-only"> complete</span></span>
    </div>
  );
}
