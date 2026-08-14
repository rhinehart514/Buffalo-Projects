"use client";

import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Icon } from "./Icon";

import { cn } from "@/lib/utils";

export interface DisclosureProps extends Omit<
  ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Root>,
  "children" | "title"
> {
  title: ReactNode;
  summary?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  triggerClassName?: string;
  panelClassName?: string;
}

export function Disclosure({
  title,
  summary,
  meta,
  children,
  className,
  triggerClassName,
  panelClassName,
  ...props
}: DisclosureProps) {
  return (
    <CollapsiblePrimitive.Root
      className={cn(
        "group/disclosure border-y border-border bg-transparent",
        className,
      )}
      {...props}
    >
      <CollapsiblePrimitive.Trigger
        className={cn(
          "group/trigger focus-blue flex min-h-11 w-full items-center gap-3 py-3 text-left",
          "disabled:pointer-events-none disabled:opacity-40",
          triggerClassName,
        )}
      >
        <Icon
          name="chevron-right"
          className="size-4 shrink-0 text-foreground-secondary transition-transform duration-150 group-data-[panel-open]/trigger:rotate-90 motion-reduce:transition-none"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">
            {title}
          </span>
          {summary ? (
            <span className="mt-0.5 block text-xs text-foreground-secondary">
              {summary}
            </span>
          ) : null}
        </span>
        {meta ? (
          <span className="shrink-0 text-xs text-foreground-secondary">
            {meta}
          </span>
        ) : null}
      </CollapsiblePrimitive.Trigger>
      <CollapsiblePrimitive.Panel
        className={cn(
          "h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 ease-out",
          "data-[starting-style]:h-0 data-[ending-style]:h-0 motion-reduce:transition-none",
          panelClassName,
        )}
      >
        <div className="pb-4 pl-7 text-sm text-foreground-secondary">
          {children}
        </div>
      </CollapsiblePrimitive.Panel>
    </CollapsiblePrimitive.Root>
  );
}
