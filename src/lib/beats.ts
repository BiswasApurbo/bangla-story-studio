import type { Act, Settings, Story, SymbolicObject } from "./schema";
import { beatTotals, paceFor, rangeState } from "./duration";
import { countWords, hasDigit, parseAmount } from "./text";
import { formatDuration } from "./time";

export interface Check {
  id: string;
  label: string;
  ok: boolean;
}

/** An act counts as written once it reaches this share of its target length. */
export const MIN_SHARE = 0.6;

export function actChecks(act: Act, symbols: Pick<SymbolicObject, "id">[]): Check[] {
  const words = countWords(act.content);
  const need = Math.ceil(act.targetWords * MIN_SHARE);
  const checks: Check[] = [
    {
      id: "content",
      label: need > 0 ? `Written to at least ${need} words (now ${words})` : "Has text",
      ok: words > 0 && words >= need,
    },
  ];
  for (const f of act.fields) {
    const name = f.labelEn || f.labelBn || f.key;
    const value = f.value.trim();
    if (f.kind === "number") {
      checks.push({ id: f.key, label: `${name}: has an exact number`, ok: hasDigit(value) });
    } else if (f.kind === "symbol") {
      checks.push({ id: f.key, label: `${name}: chosen`, ok: symbols.some((s) => s.id === value) });
    } else {
      checks.push({ id: f.key, label: `${name}: filled in`, ok: value !== "" });
    }
  }
  return checks;
}

/** Every symbol an act uses, whether tagged or picked in a symbol field. */
export function actSymbolIds(act: Act): string[] {
  const fromFields = act.fields.filter((f) => f.kind === "symbol" && f.value).map((f) => f.value);
  return [...new Set([...fromFields, ...act.symbolIds])];
}

function field(story: Story, actKey: string, fieldKey: string): string {
  return story.acts.find((a) => a.key === actKey)?.fields.find((f) => f.key === fieldKey)?.value ?? "";
}

export function storyChecks(
  story: Story,
  settings: Settings,
  symbols: Pick<SymbolicObject, "id">[],
): Check[] {
  const checks: Check[] = [
    { id: "title", label: "Story has a title", ok: story.title.trim() !== "" },
    { id: "logline", label: "Logline written", ok: story.logline.trim() !== "" },
  ];
  if (story.minSeconds > 0 || story.maxSeconds > 0) {
    const { seconds } = beatTotals(story.acts, paceFor(story, settings));
    const range =
      story.maxSeconds > 0
        ? `lands in ${formatDuration(story.minSeconds)}–${formatDuration(story.maxSeconds)}`
        : `runs at least ${formatDuration(story.minSeconds)}`;
    checks.push({
      id: "length",
      label: `Narration ${range} (now ${formatDuration(seconds)})`,
      ok: rangeState(seconds, story.minSeconds, story.maxSeconds) === "in",
    });
  }
  if (story.templateId === "family") {
    const planted = field(story, "hook", "symbol");
    const known = symbols.some((s) => s.id === planted);
    const middle = story.acts.filter((a) => a.key !== "hook" && a.key !== "payoff");
    checks.push(
      {
        id: "symbol-returns",
        label: "The hook's symbolic object returns in the payoff",
        ok: known && field(story, "payoff", "symbol") === planted,
      },
      {
        id: "symbol-middle",
        label: "The object is seen at least once between hook and payoff",
        ok: known && middle.some((a) => actSymbolIds(a).includes(planted)),
      },
      {
        id: "exam-contrast",
        label: "The two exam results are different numbers",
        ok: differs(field(story, "exam", "result"), field(story, "exam", "rivalResult")),
      },
      { id: "moral", label: "Moral line written", ok: story.moral.trim() !== "" },
    );
  }
  return checks;
}

function differs(a: string, b: string): boolean {
  if (!hasDigit(a) || !hasDigit(b)) return false;
  const na = decimal(a);
  const nb = decimal(b);
  return na !== nb;
}
function decimal(v: string): string {
  const m = v.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).match(/\d+(?:\.\d+)?/);
  return m ? String(Number(m[0])) : String(parseAmount(v));
}

export interface Completeness {
  done: number;
  total: number;
  percent: number;
  acts: { act: Act; checks: Check[]; complete: boolean }[];
  story: Check[];
}

export function completeness(
  story: Story,
  settings: Settings,
  symbols: Pick<SymbolicObject, "id">[],
): Completeness {
  const acts = story.acts.map((act) => {
    const checks = actChecks(act, symbols);
    return { act, checks, complete: checks.every((c) => c.ok) };
  });
  const storyLevel = storyChecks(story, settings, symbols);
  const all = [...acts.flatMap((a) => a.checks), ...storyLevel];
  const done = all.filter((c) => c.ok).length;
  // Floor, so 100% is only ever shown when every check really passes.
  return { done, total: all.length, percent: Math.floor((done / all.length) * 100), acts, story: storyLevel };
}
