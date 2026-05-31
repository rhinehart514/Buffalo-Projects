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

function sourceDotClass(state: SourceDockState) {
  if (state === "connected") {
    return "bg-success";
  }
  if (state === "soon") {
    return "bg-foreground/25";
  }
  return "bg-foreground/35";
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
        className={cn("mt-3 grid gap-2", layout === "grid" && "sm:grid-cols-3")}
      >
        {items.map((item) => {
          const content = (
            <div className="flex h-full items-start gap-3 rounded-card border border-glass-border bg-background/35 px-3 py-3 transition-colors hover:border-glass-border-hover hover:bg-muted/35">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-card/70 text-foreground-secondary">
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[13px] font-medium text-foreground">
                    {item.label}
                  </p>
                  <span
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      sourceDotClass(item.state),
                    )}
                  />
                </div>
                <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-foreground-secondary">
                  {item.detail}
                </p>
                <p className="mt-2 text-[10px] font-medium uppercase tracking-wide text-foreground-tertiary">
                  {sourceStateLabel(item.state)}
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
  return (
    <MaterialLayer
      tone="strong"
      className={cn(
        "fixed inset-x-3 bottom-3 z-40 flex gap-2 rounded-shell p-2 md:hidden",
        className,
      )}
    >
      {actions.map((action) => {
        const className = cn(
          "inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-button px-3 py-2.5 text-[12px] font-medium transition-colors",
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
