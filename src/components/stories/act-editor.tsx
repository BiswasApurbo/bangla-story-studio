"use client";

import { useState } from "react";
import type { Check } from "@/lib/beats";
import { estimateSeconds, secondsForWords, type Pace } from "@/lib/duration";
import type { Act, ActField, SymbolicObject } from "@/lib/schema";
import { countWords, hasDigit } from "@/lib/text";
import { formatDuration } from "@/lib/time";
import { Bn, Button, Icon, IconButton, NumberField, SelectField, StitchMeter, TextArea, TextField, cx } from "../ui";
import { CheckList } from "./check-list";

/** Beyond this many library objects, unused ones hide behind a button. */
const SHOW_ALL_LIMIT = 8;

export const actToggleId = (actId: string) => `${actId}-toggle`;

export function ActEditor({
  act, index, count, checks, complete, pace, symbols, storySymbolIds, open, startEditing,
  onToggle, onOpen, onChange, onMove, onDelete, onNewSymbol,
}: {
  act: Act;
  index: number;
  count: number;
  checks: Check[];
  complete: boolean;
  pace: Pace;
  symbols: SymbolicObject[];
  /** Objects already used anywhere in this story; offered first. */
  storySymbolIds: Set<string>;
  open: boolean;
  startEditing: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onChange: (patch: Partial<Act> | ((a: Act) => Act)) => void;
  onMove: (by: -1 | 1) => void;
  onDelete: () => void;
  /** Null field key: tag the act instead of filling a field. */
  onNewSymbol: (fieldKey: string | null) => void;
}) {
  const [editing, setEditing] = useState(startEditing);
  const words = countWords(act.content);
  const seconds = estimateSeconds(act.content, pace);
  const name = act.titleBn || act.titleEn || "Untitled act";
  const starterUsed = act.starter !== "" && act.content.includes(act.starter);

  const setField = (key: string, value: string) =>
    onChange((a) => ({ ...a, fields: a.fields.map((f) => (f.key === key ? { ...f, value } : f)) }));
  const insertStarter = () =>
    onChange((a) => ({
      ...a,
      content: a.content === "" ? a.starter : `${a.content}${a.content.endsWith("\n") ? "" : "\n"}${a.starter}`,
    }));

  return (
    <section id={act.id} aria-label={`Act ${index + 1}: ${name}`} className="scroll-mt-28 border-t border-line lg:scroll-mt-4">
      <div className="flex flex-wrap items-center gap-x-1 py-2">
        <h3 className="min-w-0 grow basis-full sm:basis-0">
          <button
            type="button"
            id={actToggleId(act.id)}
            aria-expanded={open}
            aria-controls={`${act.id}-body`}
            onClick={onToggle}
            className="flex w-full items-start gap-3 rounded-lg py-2 text-left hover:bg-hover sm:px-2"
          >
            <span className="w-7 shrink-0 text-right text-lg text-muted tabular-nums">{index + 1}</span>
            <span className="min-w-0 grow">
              <span className="block text-lg break-words">
                <Bn>{act.titleBn}</Bn>
                {act.titleBn && act.titleEn && " "}
                <span className={cx(act.titleBn && "text-base font-normal text-muted")}>{act.titleEn}</span>
                {!act.titleBn && !act.titleEn && "Untitled act"}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 font-sans text-sm font-normal text-muted tabular-nums">
                <span className={cx("inline-flex items-center gap-1", complete ? "text-good" : "text-warn")}>
                  {complete && <Icon name="check" className="size-4" />}
                  {complete ? "Complete" : `${checks.filter((c) => !c.ok).length} left to do`}
                </span>
                <span>{words} of {act.targetWords} words</span>
                <span>{formatDuration(seconds)}</span>
              </span>
            </span>
            <Icon name={open ? "up" : "down"} className="mt-1 size-5 text-muted" />
          </button>
        </h3>
        <div className="ml-auto flex">
          <IconButton label={`Move up: ${name}`} disabled={index === 0} onClick={() => onMove(-1)} id={`${act.id}-up`}><Icon name="up" /></IconButton>
          <IconButton label={`Move down: ${name}`} disabled={index === count - 1} onClick={() => onMove(1)} id={`${act.id}-down`}><Icon name="down" /></IconButton>
          <IconButton
            label={`Edit title and target: ${name}`}
            aria-expanded={open && editing}
            onClick={() => {
              setEditing(!(open && editing));
              onOpen();
            }}
          >
            <Icon name="edit" />
          </IconButton>
          <IconButton label={`Delete act: ${name}`} onClick={onDelete}><Icon name="trash" /></IconButton>
        </div>
      </div>

      <div id={`${act.id}-body`} hidden={!open} className="pb-8 sm:pr-2 sm:pl-12">
        {open && (
          <div className="space-y-5">
            {editing ? (
              <div className="grid gap-4 border-l-2 border-accent pl-4 sm:grid-cols-2">
                <TextField label="Bangla title" lang="bn" value={act.titleBn} onValue={(titleBn) => onChange({ titleBn })} autoFocus />
                <TextField label="English title" value={act.titleEn} onValue={(titleEn) => onChange({ titleEn })} />
                <TextArea className="sm:col-span-2" label="Guidance" rows={2} value={act.guidance} onValue={(guidance) => onChange({ guidance })} />
                <NumberField label="Target words" max={5000} value={act.targetWords} onValue={(targetWords) => onChange({ targetWords })} />
                <div className="flex items-end justify-end">
                  <Button
                    small
                    onClick={() => {
                      setEditing(false);
                      document.getElementById(actToggleId(act.id))?.focus();
                    }}
                  >
                    Done
                  </Button>
                </div>
              </div>
            ) : (
              act.guidance && <p className="max-w-[65ch] whitespace-pre-wrap break-words text-muted">{act.guidance}</p>
            )}

            {act.fields.length > 0 && (
              <div className="grid items-start gap-4 sm:grid-cols-2">
                {act.fields.map((f) => (
                  <ActFieldInput key={f.key} field={f} symbols={symbols} onValue={(v) => setField(f.key, v)} onNewSymbol={() => onNewSymbol(f.key)} />
                ))}
              </div>
            )}

            <div>
              <TextArea
                label="Narration · বর্ণনা"
                lang="bn"
                rows={6}
                value={act.content}
                onValue={(content) => onChange({ content })}
                inputClassName="font-story text-lg leading-loose px-4 py-3"
              />
              <StitchMeter className="mt-2" value={words} max={act.targetWords} label={`${name}: words written`} tone={words >= act.targetWords ? "good" : "accent"} />
              <p className="mt-1.5 text-sm text-muted tabular-nums">
                <span className="text-text">{words}</span> of {act.targetWords} words · <span className="text-text">{formatDuration(seconds)}</span> of
                about {formatDuration(secondsForWords(act.targetWords, pace))}
              </p>
              {act.starter && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Button small onClick={insertStarter} disabled={starterUsed}>
                    <Icon name="plus" className="size-4" /> {starterUsed ? "Starter line is in" : "Insert starter line"}
                  </Button>
                  {!starterUsed && <Bn className="min-w-0 basis-64 grow font-story text-muted">{act.starter}</Bn>}
                </div>
              )}
            </div>

            <SymbolTags
              act={act} symbols={symbols} storySymbolIds={storySymbolIds} onNew={() => onNewSymbol(null)}
              onToggle={(id) =>
                onChange((a) => ({
                  ...a,
                  symbolIds: a.symbolIds.includes(id) ? a.symbolIds.filter((x) => x !== id) : [...a.symbolIds, id],
                }))
              }
            />

            <div>
              <h4 className="mb-1.5 text-sm font-medium text-muted">Checks</h4>
              <CheckList checks={checks} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function ActFieldInput({
  field, symbols, onValue, onNewSymbol,
}: {
  field: ActField;
  symbols: SymbolicObject[];
  onValue: (v: string) => void;
  onNewSymbol: () => void;
}) {
  const label = (
    <>
      <Bn>{field.labelBn}</Bn>
      {field.labelBn && field.labelEn && " · "}
      {field.labelEn}
    </>
  );
  if (field.kind === "symbol") {
    const chosen = symbols.find((s) => s.id === field.value);
    const options = [
      { value: "", label: symbols.length > 0 ? "Choose an object" : "No objects in the library yet" },
      ...symbols.map((s) => ({ value: s.id, label: `${s.name || "Unnamed object"}${s.doNotReuse ? " (do not reuse)" : ""}` })),
    ];
    if (field.value && !chosen) options.push({ value: field.value, label: "Missing object" });
    return (
      <div className="min-w-0">
        <SelectField
          label={label} value={field.value} onValue={onValue} options={options}
          hint={chosen?.doNotReuse ? `Marked do not reuse. ${chosen.doNotReuseReason}`.trim() : chosen?.meaning}
        />
        <Button small variant="ghost" className="mt-1 -ml-3" onClick={onNewSymbol}>
          <Icon name="plus" className="size-4" /> Add new object
        </Button>
      </div>
    );
  }
  const vague = field.kind === "number" && field.value.trim() !== "" && !hasDigit(field.value);
  return (
    <TextField
      label={label}
      lang="bn"
      value={field.value}
      onValue={onValue}
      placeholder={field.placeholder}
      hint={field.kind === "number" ? "Needs an exact number, like ৪২ or 42." : undefined}
      error={vague ? "Add an exact number, like ৪২ or 42." : null}
    />
  );
}

function SymbolTags({
  act, symbols, storySymbolIds, onToggle, onNew,
}: {
  act: Act;
  symbols: SymbolicObject[];
  storySymbolIds: Set<string>;
  onToggle: (id: string) => void;
  onNew: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const inFields = new Set(act.fields.filter((f) => f.kind === "symbol").map((f) => f.value));
  const others = symbols.filter((s) => !inFields.has(s.id));
  const near = others.filter((s) => storySymbolIds.has(s.id));
  const shown = showAll || others.length <= SHOW_ALL_LIMIT ? others : near;
  const labelId = `${act.id}-symbols`;
  return (
    <div role="group" aria-labelledby={labelId}>
      <h4 id={labelId} className="mb-1.5 text-sm font-medium text-muted">Other objects seen in this act</h4>
      <div className="flex flex-wrap gap-2">
        {shown.map((s) => {
          const on = act.symbolIds.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(s.id)}
              className={cx(
                "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-left text-sm transition-colors",
                on ? "border-accent bg-accent/15 text-text" : "border-control/60 text-muted hover:bg-hover hover:text-text",
              )}
            >
              {on && <Icon name="check" className="size-4 text-accent" />}
              <Bn>{s.name || "Unnamed object"}</Bn>
              {s.doNotReuse && <span className="text-warn">(do not reuse)</span>}
            </button>
          );
        })}
        {shown.length < others.length && (
          <Button small variant="ghost" onClick={() => setShowAll(true)}>Show all {others.length} objects</Button>
        )}
        <Button small variant="ghost" onClick={onNew}>
          <Icon name="plus" className="size-4" /> Add new object
        </Button>
      </div>
    </div>
  );
}
