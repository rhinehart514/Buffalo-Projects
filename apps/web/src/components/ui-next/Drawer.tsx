"use client";

import { type ReactNode } from "react";
import { Drawer as VaulDrawer } from "vaul";

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  title?: string;
}

export function Drawer({ open, onOpenChange, children, title }: DrawerProps) {
  return (
    <VaulDrawer.Root open={open} onOpenChange={onOpenChange}>
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-background/70" />
        <VaulDrawer.Content className="fixed inset-x-0 bottom-0 z-50 mt-24 flex max-h-[85vh] flex-col rounded-t-2xl border-t border-glass-border bg-glass-fill">
          <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-glass-fill-elevated" />
          <div className="flex-1 overflow-y-auto px-6 pb-8 pt-4">
            {title && (
              <VaulDrawer.Title className="mb-4 text-lg font-semibold text-foreground">
                {title}
              </VaulDrawer.Title>
            )}
            {children}
          </div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  );
}
