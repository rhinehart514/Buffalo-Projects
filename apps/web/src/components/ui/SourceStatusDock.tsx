import Link from "next/link";
import type { ReactNode } from "react";

import { MaterialLayer } from "./MaterialLayer";

import { cn } from "@/lib/utils";

export type SourceDockState = "connected" | "idle" | "soon";

export interface SourceDockItem {
  id: string;
  label: string;
  detail: string;
  state: SourceDockState;
  icon: ReactNode;
  href?: string;
  actionLabel?: string;
}

function stateLabel(state: SourceDockState) {
  if (state === "connected") {
    return "Connected";
  }
  if (state === "soon") {
    return "Soon";
  }
  return "Available";
}

export interface SourceStatusDockProps {
  items: SourceDockItem[];
  className?: string;
  title?: string;
  caption?: string;
  layout?: "grid" | "stack";
}

export function SourceStatusDock({
  items,
  className,
  title = "Sources",
  caption,
  layout = "grid",
}: SourceStatusDockProps) {
  return (
    <MaterialLayer
      tone="strong"
      className={cn("rounded-shell p-3 sm:p-4", className)}
    >
      <div>
        <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
        {caption ? (
          <p className="mt-1 max-w-[42rem] text-[12px] leading-5 text-foreground-secondary">
            {caption}
          </p>
        ) : null}
      </div>

      <div
        className={cn("mt-3 grid gap-1", layout === "grid" && "sm:grid-cols-3")}
      >
        {items.map((item) => {
          const content = (
            <div className="flex items-start gap-3 rounded-card px-2 py-2.5 transition-colors hover:bg-muted/40">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-control border border-border bg-card text-foreground-secondary">
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-medium text-foreground">
                    {item.label}
                  </p>
                  <span
                    className={cn(
                      "shrink-0 rounded-badge border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em]",
                      item.state === "connected"
                        ? "border-success/40 text-success"
                        : "border-border text-foreground-tertiary",
                    )}
                  >
                    {stateLabel(item.state)}
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                  {item.detail}
                </p>
              </div>
            </div>
          );

          return item.href ? (
            <Link key={item.id} href={item.href} className="block">
              {content}
            </Link>
          ) : (
            <div key={item.id}>{content}</div>
          );
        })}
      </div>
    </MaterialLayer>
  );
}
