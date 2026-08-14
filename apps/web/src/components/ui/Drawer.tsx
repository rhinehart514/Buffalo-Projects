"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { type ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  title?: string;
  description?: string;
  className?: string;
}

/**
 * Drawer is Buffalo's mobile disclosure surface. Base UI owns focus trapping,
 * scroll locking, Escape, outside press, swipe dismissal, and virtual-keyboard
 * handling; Buffalo owns the quiet eggshell/ink presentation.
 */
export function Drawer({
  open,
  onOpenChange,
  children,
  title,
  description,
  className,
}: DrawerProps) {
  return (
    <DrawerPrimitive.Root
      open={open}
      onOpenChange={onOpenChange}
      swipeDirection="down"
    >
      <DrawerPrimitive.VirtualKeyboardProvider>
        <DrawerPrimitive.Portal>
          <DrawerPrimitive.Backdrop
            data-slot="drawer-overlay"
            className={cn(
              "fixed inset-0 z-50 bg-background/70 opacity-[calc(1-var(--drawer-swipe-progress))]",
              "transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0 data-swiping:transition-none",
            )}
          />
          <DrawerPrimitive.Viewport className="pointer-events-none fixed inset-0 z-50 select-none">
            <DrawerPrimitive.Popup
              data-slot="drawer-popup"
              className={cn(
                "group/drawer pointer-events-auto fixed inset-x-0 bottom-0 flex max-h-[85dvh] flex-col",
                "rounded-t-shell border-t border-border bg-card text-card-foreground outline-none",
                "transform-[translate3d(0,var(--drawer-swipe-movement-y),0)] transition-[transform,opacity] duration-300 ease-out",
                "data-starting-style:translate-y-full data-ending-style:translate-y-full data-swiping:transition-none",
                "pb-[env(safe-area-inset-bottom)]",
                className,
              )}
            >
              <div
                aria-hidden="true"
                className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-muted"
              />
              <DrawerPrimitive.Content className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-8 pt-4 select-text">
                {title ? (
                  <DrawerPrimitive.Title className="mb-1 text-lg font-semibold text-foreground">
                    {title}
                  </DrawerPrimitive.Title>
                ) : null}
                {description ? (
                  <DrawerPrimitive.Description className="mb-4 text-sm leading-relaxed text-foreground-secondary">
                    {description}
                  </DrawerPrimitive.Description>
                ) : null}
                {title && !description ? <div className="mb-3" /> : null}
                {children}
              </DrawerPrimitive.Content>
            </DrawerPrimitive.Popup>
          </DrawerPrimitive.Viewport>
        </DrawerPrimitive.Portal>
      </DrawerPrimitive.VirtualKeyboardProvider>
    </DrawerPrimitive.Root>
  );
}
