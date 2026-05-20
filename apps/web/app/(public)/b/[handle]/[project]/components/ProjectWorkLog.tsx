import { SectionHeader } from "./SectionHeader";
import {
  formatRelativeDate,
  sourceIcon,
  sourceLabel,
  toEntryDate,
} from "./workEntryHelpers";

import type { WorkEntry } from "@/types/accelerator";

interface Props {
  entries: WorkEntry[];
}

export function ProjectWorkLog({ entries }: Props) {
  return (
    <div className="space-y-4">
      <SectionHeader
        label="Work log"
        title="Timeline of captured work."
        count={`${entries.length} update${entries.length === 1 ? "" : "s"}`}
      />
      <div className="relative space-y-3 pl-4 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-white/[0.08] sm:pl-5 sm:before:left-[9px]">
        {entries.map((entry) => {
          const d = toEntryDate(entry);
          return (
            <div
              key={entry.id}
              className="relative flex flex-col gap-3 rounded-card border border-glass-border bg-background px-4 py-3.5 sm:flex-row sm:items-start"
            >
              <span className="absolute -left-[21px] top-5 h-2.5 w-2.5 rounded-full border border-primary/50 bg-primary shadow-[0_0_0_5px_hsl(var(--primary-subtle))] sm:-left-[25px]" />
              {/* Source badge */}
              <span className="w-fit shrink-0 rounded-full border border-glass-border px-2 py-1 text-[9px] font-mono uppercase tracking-wide text-foreground-secondary">
                {sourceIcon(entry)}
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm text-foreground">{entry.title}</p>
                {entry.annotation && (
                  <p className="text-xs leading-5 text-foreground-secondary">
                    {entry.annotation}
                  </p>
                )}
              </div>
              <div className="shrink-0 space-y-0.5 text-left sm:text-right">
                <p className="text-[10px] text-foreground-secondary">
                  {formatRelativeDate(d)}
                </p>
                <p className="text-[9px] font-mono uppercase tracking-wide text-pen-text-tertiary">
                  {sourceLabel(entry)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
