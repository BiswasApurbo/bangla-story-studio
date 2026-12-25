import type { Check } from "@/lib/beats";
import { Icon, cx } from "../ui";

export function CheckList({ checks, className }: { checks: Check[]; className?: string }) {
  return (
    <ul className={cx("space-y-1 text-sm", className)}>
      {checks.map((c) => (
        <li key={c.id} className="flex items-start gap-2">
          {c.ok ? (
            <Icon name="check" className="mt-0.5 size-4 text-good" />
          ) : (
            <span aria-hidden="true" className="mt-1 ml-0.5 mr-0.5 size-3 shrink-0 rounded-full border-2 border-warn" />
          )}
          <span className={cx("min-w-0", c.ok && "text-muted")}>
            <span className="sr-only">{c.ok ? "Done: " : "To do: "}</span>
            {c.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
