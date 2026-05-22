import { SectionHeader } from "./SectionHeader";
import {
  formatRelativeDate,
  sourceIcon,
  sourceLabel,
  toEntryDate,
} from "./workEntryHelpers";

import {
  Badge,
  Card,
  CardDescription,
  CardMeta,
  CardTitle,
  Dot,
} from "@/components/ui-next";
import type { WorkEntry } from "@/types/accelerator";

interface Props {
  entries: WorkEntry[];
}

export function ProjectWorkLog({ entries }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="Work log"
        title="Timeline of captured work."
        count={`${entries.length} update${entries.length === 1 ? "" : "s"}`}
      />
      <div className="relative flex flex-col gap-3 pl-4 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-border sm:pl-5 sm:before:left-[9px]">
        {entries.map((entry) => {
          const d = toEntryDate(entry);
          return (
            <Card
              key={entry.id}
              className="relative flex flex-col gap-3 sm:flex-row sm:items-start"
              padding="sm"
            >
              <Dot
                variant="primary"
                className="absolute -left-[21px] top-5 size-2.5 border border-border shadow-sm sm:-left-[25px]"
              />
              <Badge variant="outline" appearance="ghost" size="xs">
                {sourceIcon(entry)}
              </Badge>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <CardTitle as="h3" className="text-sm">
                  {entry.title}
                </CardTitle>
                {entry.annotation && (
                  <CardDescription className="text-xs leading-5">
                    {entry.annotation}
                  </CardDescription>
                )}
              </div>
              <div className="flex shrink-0 flex-col gap-1 text-left sm:text-right">
                <CardDescription className="text-[10px] leading-none">
                  {formatRelativeDate(d)}
                </CardDescription>
                <CardMeta className="text-[9px] tracking-wide">
                  {sourceLabel(entry)}
                </CardMeta>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
