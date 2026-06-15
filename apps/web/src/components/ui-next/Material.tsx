"use client";

import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "@/lib/utils";

type MaterialLayerProps = ComponentPropsWithoutRef<"div"> & {
  children: ReactNode;
  tone?: "quiet" | "strong";
};

export function MaterialLayer({
  children,
  tone = "quiet",
  className,
  ...props
}: MaterialLayerProps) {
  return (
    <div
      className={cn(
        // Flat material — depth from a hairline border + one fill step, not
        // frosted glass. Quiet tone is borderline-flat; strong tone earns a
        // single restrained elevation step for floating/docked surfaces.
        "relative border border-glass-border bg-glass-fill backdrop-blur-surface",
        "supports-[backdrop-filter]:bg-glass-fill",
        tone === "strong" &&
          "border-glass-border-strong bg-glass-fill-elevated shadow-md shadow-background/40 supports-[backdrop-filter]:bg-glass-fill-elevated",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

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

function sourceStateLabel(state: SourceDockState) {
  if (state === "connected") {
    return "Connected";
  }
  if (state === "soon") {
    return "Soon";
  }
  return "Available";
}

// Status pill class — connected reads in brand blue (success token), pending
// states stay muted so an unconnected source never looks live.
function sourceTagClass(state: SourceDockState) {
  if (state === "connected") {
    return "border-success/40 text-success";
  }
  return "border-border text-foreground-tertiary";
}

export function SourceStatusDock({
  items,
  className,
  title = "Sources",
  caption,
  layout = "grid",
}: {
  items: SourceDockItem[];
  className?: string;
  title?: string;
  caption?: string;
  layout?: "grid" | "stack";
}) {
  return (
    <MaterialLayer
      tone="strong"
      className={cn("rounded-shell p-3 sm:p-4", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
          {caption ? (
            <p className="mt-1 max-w-[42rem] text-[12px] leading-5 text-foreground-secondary">
              {caption}
            </p>
          ) : null}
        </div>
      </div>

      <div
        className={cn("mt-3 grid gap-1", layout === "grid" && "sm:grid-cols-3")}
      >
        {items.map((item) => {
          const content = (
            <div className="flex items-start gap-3 rounded-card px-2 py-2.5 transition-colors hover:bg-muted/40">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-control border border-border bg-card/60 text-foreground-secondary">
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
                      sourceTagClass(item.state),
                    )}
                  >
                    {sourceStateLabel(item.state)}
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                  {item.detail}
                </p>
              </div>
            </div>
          );

          if (item.href) {
            return (
              <Link key={item.id} href={item.href} className="block">
                {content}
              </Link>
            );
          }

          return <div key={item.id}>{content}</div>;
        })}
      </div>
    </MaterialLayer>
  );
}

export interface MaterialAction {
  id: string;
  label: string;
  icon?: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  primary?: boolean;
}

export function MobileActionDock({
  actions,
  className,
}: {
  actions: MaterialAction[];
  className?: string;
}) {
  // Primary-action-first on mobile (STACK.md §0): the marked primary action
  // leads regardless of source order so the most-reachable thumb slot carries
  // the most-likely tap. Stable within each group otherwise.
  const orderedActions = [...actions].sort((a, b) => {
    if (a.primary === b.primary) {
      return 0;
    }
    return a.primary ? -1 : 1;
  });

  return (
    <MaterialLayer
      tone="strong"
      // Thumb-zone dock: fixed to the bottom, mobile-only, stacked 80px above
      // the bottom edge so it floats clear above the z-50 MobileCommandBar with
      // a 12px gap. The command bar below now owns the home-indicator clearance,
      // so this dock no longer carries its own safe-area inset.
      className={cn(
        "fixed inset-x-3 bottom-20 z-40 flex gap-2 rounded-shell p-2 md:hidden",
        className,
      )}
    >
      {orderedActions.map((action) => {
        const className = cn(
          // ≥44px touch targets (STACK.md §0 touch rule): min-h-11 guarantees
          // the thumb zone even on a one-line label.
          "inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-button px-3 py-2.5 text-[12px] font-medium transition-colors",
          action.primary
            ? "bg-foreground text-background hover:bg-foreground/90"
            : "bg-background/50 text-foreground-secondary hover:bg-muted hover:text-foreground",
          action.disabled && "pointer-events-none opacity-50",
        );
        const content = (
          <>
            {action.icon ? (
              <span className="shrink-0">{action.icon}</span>
            ) : null}
            <span className="truncate">{action.label}</span>
          </>
        );

        if (action.href) {
          return (
            <Link key={action.id} href={action.href} className={className}>
              {content}
            </Link>
          );
        }

        return (
          <button
            key={action.id}
            type="button"
            className={className}
            onClick={action.onClick}
            disabled={action.disabled}
          >
            {content}
          </button>
        );
      })}
    </MaterialLayer>
  );
}
