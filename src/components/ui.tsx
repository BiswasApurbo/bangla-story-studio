"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "@/lib/toast";

type Tone = "neutral" | "good" | "warn" | "bad" | "info" | "accent";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

const BUTTON = {
  primary: "bg-accent text-accent-ink font-semibold hover:bg-[#ffc062]",
  secondary: "bg-raised border border-control/60 hover:bg-hover",
  ghost: "hover:bg-hover text-muted hover:text-text",
  danger: "bg-raised border border-bad/60 text-bad hover:bg-bad/15",
};
export type ButtonVariant = keyof typeof BUTTON;

const buttonClass = (variant: ButtonVariant, small: boolean, extra?: string) =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-lg transition-colors select-none",
    "disabled:opacity-50 disabled:cursor-not-allowed",
    small ? "min-h-9 px-3 text-sm" : "min-h-11 px-4",
    BUTTON[variant],
    extra,
  );

export function Button({
  variant = "secondary",
  small = false,
  className,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & { variant?: ButtonVariant; small?: boolean }) {
  return <button type={type} className={buttonClass(variant, small, className)} {...props} />;
}

export function LinkButton({
  variant = "secondary",
  small = false,
  className,
  href,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & { href: string; variant?: ButtonVariant; small?: boolean }) {
  return <Link href={href} className={buttonClass(variant, small, className)} {...props} />;
}

/** Square button for an icon; `label` is what screen readers and tooltips say. */
export function IconButton({
  label,
  className,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        "inline-grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors",
        "hover:bg-hover hover:text-text disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

export const inputClass =
  "w-full rounded-lg border border-control/70 bg-ink px-3 py-2 min-h-11 hover:border-control aria-[invalid=true]:border-bad";

export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  className?: string;
  /** Receives the ids that tie the control to its label and hint. */
  children: (a11y: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode;
}) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={cx("min-w-0", className)}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-muted">
        {label}
      </label>
      {children({
        id,
        "aria-describedby": note ? `${id}-note` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cx("mt-1 text-sm", error ? "text-bad" : "text-muted")}>
          {note}
        </p>
      )}
    </div>
  );
}

type FieldBase = { label: React.ReactNode; hint?: React.ReactNode; error?: string | null; className?: string };

export function TextField({
  label, hint, error, className, value, onValue, inputClassName, ...props
}: FieldBase &
  Omit<React.ComponentProps<"input">, "value" | "onChange" | "className"> & {
    value: string;
    onValue: (v: string) => void;
    inputClassName?: string;
  }) {
  return (
    <Field {...{ label, hint, error, className }}>
      {(a) => (
        <input
          {...a}
          {...props}
          data-autofocus={props.autoFocus || undefined}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          className={cx(inputClass, inputClassName)}
        />
      )}
    </Field>
  );
}

/** Grows with its text, so long Bangla paragraphs are never hidden in a scrollbox. */
export function TextArea({
  label, hint, error, className, value, onValue, inputClassName, rows = 3, ...props
}: FieldBase &
  Omit<React.ComponentProps<"textarea">, "value" | "onChange" | "className"> & {
    value: string;
    onValue: (v: string) => void;
    inputClassName?: string;
  }) {
  return (
    <Field {...{ label, hint, error, className }}>
      {(a) => (
        <textarea
          {...a}
          {...props}
          data-autofocus={props.autoFocus || undefined}
          rows={rows}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          className={cx(inputClass, "field-sizing-content resize-y", inputClassName)}
          style={{ minHeight: `${rows * 1.6 + 1.1}em` }}
        />
      )}
    </Field>
  );
}

export function SelectField<T extends string>({
  label, hint, error, className, value, onValue, options, ...props
}: FieldBase &
  Omit<React.ComponentProps<"select">, "value" | "onChange" | "className"> & {
    value: T;
    onValue: (v: T) => void;
    options: readonly { value: T; label: string }[];
  }) {
  return (
    <Field {...{ label, hint, error, className }}>
      {(a) => (
        <select
          {...a}
          {...props}
          value={value}
          onChange={(e) => onValue(e.target.value as T)}
          className={cx(inputClass, "truncate pr-8")}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/**
 * Whole numbers. Lets you clear the box while typing; commits only valid values
 * and snaps back to the last good one on leaving the field.
 */
export function NumberField({
  label, hint, className, value, onValue, min = 0, max = 999999, step = 1, ...props
}: FieldBase &
  Omit<React.ComponentProps<"input">, "value" | "onChange" | "className" | "min" | "max" | "step"> & {
    value: number;
    onValue: (v: number) => void;
    min?: number;
    max?: number;
    step?: number;
  }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(value);
  const read = (s: string): number | null => {
    const latin = s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).trim();
    if (latin === "" || Number.isNaN(Number(latin))) return null;
    const n = step < 1 ? Number(latin) : Math.round(Number(latin));
    return n >= min && n <= max ? n : null;
  };
  const bad = draft !== null && read(draft) === null;
  return (
    <Field label={label} hint={hint} className={className} error={bad ? `Enter a number from ${min} to ${max}.` : null}>
      {(a) => (
        <input
          {...a}
          {...props}
          inputMode={step < 1 ? "decimal" : "numeric"}
          value={shown}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = read(e.target.value);
            if (n !== null) onValue(n);
          }}
          onBlur={() => setDraft(null)}
          className={cx(inputClass, "tabular-nums")}
        />
      )}
    </Field>
  );
}

export function Checkbox({
  label, hint, checked, onValue, disabled, className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  checked: boolean;
  onValue: (v: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label className={cx("flex min-h-9 items-start gap-3 py-1", disabled ? "opacity-60" : "cursor-pointer", className)}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onValue(e.target.checked)}
        className="mt-1 size-5 shrink-0 accent-accent"
      />
      <span className="min-w-0">
        {label}
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

const TONES: Record<Tone, string> = {
  neutral: "bg-hover text-muted",
  good: "bg-good/15 text-good",
  warn: "bg-warn/15 text-warn",
  bad: "bg-bad/15 text-bad",
  info: "bg-info/15 text-info",
  accent: "bg-accent/15 text-accent",
};

export function Badge({ tone = "neutral", children, title }: { tone?: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap", TONES[tone])}>
      {children}
    </span>
  );
}

export function DemoBadge({ show }: { show: boolean }) {
  return show ? <Badge tone="info" title="Sample content. Remove it all from Settings.">Demo</Badge> : null;
}

/** Bangla text with the language marked, so screen readers and fonts pick correctly. */
export function Bn({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span lang="bn" className={className}>
      {children}
    </span>
  );
}

export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cx("rounded-xl border border-line bg-surface p-4 sm:p-5", className)} {...props} />;
}

export function PageHeader({
  bn, title, intro, actions,
}: {
  bn: string;
  title: string;
  intro?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold">
          <Bn>{bn}</Bn> <span className="ml-1 text-xl font-medium text-muted">{title}</span>
        </h1>
        {intro && <p className="mt-1 max-w-[65ch] text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({
  title, children, action, page = false,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  /** The whole page is this message, so its title is the page heading. */
  page?: boolean;
}) {
  const Title = page ? "h1" : "p";
  return (
    <div className="rounded-xl border border-dashed border-control/60 px-5 py-10 text-center">
      <Title className="text-lg font-semibold">{title}</Title>
      {children && <p className="mx-auto mt-1 max-w-[52ch] text-muted">{children}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Progress drawn as a running stitch. */
export function StitchMeter({
  value, max, label, tone = "accent", className,
}: {
  value: number;
  max: number;
  label: string;
  tone?: "accent" | "good" | "warn" | "bad";
  className?: string;
}) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  const color = { accent: "text-accent", good: "text-good", warn: "text-warn", bad: "text-bad" }[tone];
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={Math.max(max, value)}
      className={cx("relative h-1.5 w-full", className)}
    >
      <div className="stitch absolute inset-0 text-line" />
      <div
        className={cx("stitch absolute inset-0 transition-[clip-path]", color)}
        style={{ clipPath: `inset(0 ${(1 - share) * 100}% 0 0)` }}
      />
    </div>
  );
}

export function Dialog({
  open, onClose, title, children, wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // React focuses autoFocus fields before the dialog is shown, which the browser ignores.
      el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // A nested control (a file picker, say) also fires cancel; only react to our own.
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      className={cx(
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-5 text-text shadow-2xl sm:p-6",
        wide ? "max-w-3xl" : "max-w-xl",
      )}
    >
      {open && (
        <>
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl">
              {title}
            </h2>
            <IconButton label="Close" onClick={onClose}>
              <Icon name="close" />
            </IconButton>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open, title, children, confirmLabel, onConfirm, onClose, variant = "danger",
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  /** "danger" is for losing something; use "primary" for "are you sure". */
  variant?: "danger" | "primary";
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="text-muted">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant={variant}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

/** A row of choices where exactly one is on. */
export function Segmented<T extends string>({
  label, value, onValue, options,
}: {
  label: string;
  value: T;
  onValue: (v: T) => void;
  options: readonly { value: T; label: React.ReactNode }[];
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-ink p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onValue(o.value)}
          className={cx(
            "min-h-9 rounded-lg px-3 text-sm transition-colors",
            o.value === value ? "bg-hover font-semibold text-text" : "text-muted hover:text-text",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export async function copyText(value: string, message = "Copied"): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    toast(message);
  } catch {
    toast("Copying is blocked in this browser. Select the text and copy it by hand.", { tone: "error" });
  }
}

export function downloadFile(name: string, content: string | Blob, type = "text/plain"): void {
  const blob = typeof content === "string" ? new Blob([content], { type: `${type};charset=utf-8` }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const ICONS = {
  today: "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M9 14l2 2 4-4",
  channels: "M3 6h18v12H3zM10 9.5v5l4.5-2.5z",
  stories: "M5 4h11l3 3v13H5zM8 9h8M8 13h8M8 17h5",
  library: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 5.5a3 3 0 0 1 0 5.5M18 14.5c2 .8 3 2.8 3 5.5",
  thumbnails: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01",
  queue: "M12 16V4M7 9l5-5 5 5M4 15v5h16v-5",
  crosspost: "M4 8h13l-3-3M20 16H7l3 3",
  analytics: "M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  up: "M6 14l6-6 6 6",
  down: "M6 10l6 6 6-6",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  copy: "M8 8h12v12H8zM16 8V4H4v12h4",
  download: "M12 4v12M7 11l5 5 5-5M4 20h16",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  check: "M5 12.5l4.5 4.5L19 7.5",
  warn: "M12 4L2.5 20h19zM12 10v4M12 17h.01",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  star: "M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z",
  link: "M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1-1",
  menu: "M4 7h16M4 12h16M4 17h16",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cx("shrink-0", className)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Channel identity: colour dot plus name, so colour never stands alone. */
export function ChannelTag({ channel }: { channel: { name: string; colorSlot: number } | null | undefined }) {
  if (!channel) return <span className="text-sm text-muted">No channel</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2 text-sm">
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--series-${channel.colorSlot})` }} />
      <Bn className="truncate py-0.5">{channel.name || "Unnamed channel"}</Bn>
    </span>
  );
}
