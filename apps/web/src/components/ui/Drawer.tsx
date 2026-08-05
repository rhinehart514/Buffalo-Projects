/**
 * Drawer (vaul) — the mobile sheet / side panel.
 *
 * Calm motion: vaul's spring slide is the one sanctioned gesture surface
 * (swipe-to-dismiss). The global `prefers-reduced-motion` rule clamps its
 * transition to instant, so no extra reduced-motion path is needed here.
 * vaul owns the focus trap, scroll lock, and Esc-to-close.
 *
 * Tokens, not hex: surface `bg-card`, hairline `border-border`, scrimmed
 * overlay `bg-background/70`, named `rounded-shell` corner.
 */

"use client";

import { type ReactNode } from "react";
import { Drawer as VaulDrawer } from "vaul";

import { cn } from "@/lib/utils";

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  title?: string;
  description?: string;
  className?: string;
}

export function Drawer({
  open,
  onOpenChange,
  children,
  title,
  description,
  className,
}: DrawerProps) {
  return (
    <VaulDrawer.Root open={open} onOpenChange={onOpenChange}>
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-background/70" />
        <VaulDrawer.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mt-24 flex max-h-[85vh] flex-col",
            "rounded-t-shell border-t border-border bg-card",
            "pb-[env(safe-area-inset-bottom)]",
            className,
          )}
        >
          {/* Grab handle — decorative; swipe affordance is gesture-only. */}
          <div
            aria-hidden="true"
            className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-muted"
          />
          <div className="flex-1 overflow-y-auto px-6 pb-8 pt-4">
            {title && (
              <VaulDrawer.Title className="mb-1 text-lg font-semibold text-foreground">
                {title}
              </VaulDrawer.Title>
            )}
            {description && (
              <VaulDrawer.Description className="mb-4 text-sm leading-relaxed text-foreground-secondary">
                {description}
              </VaulDrawer.Description>
            )}
            {title && !description && <div className="mb-3" />}
            {children}
          </div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  );
}
