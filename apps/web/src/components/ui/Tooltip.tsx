"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface TooltipProps {
  children: ReactElement;
  content: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  delay?: number;
  className?: string;
}

export function Tooltip({
  children,
  content,
  side = "top",
  align = "center",
  delay = 450,
  className,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Provider delay={delay}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger render={children} />
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Positioner
            side={side}
            align={align}
            sideOffset={8}
            className="z-50"
          >
            <TooltipPrimitive.Popup
              className={cn(
                "max-w-56 rounded-control border border-border bg-foreground px-2.5 py-1.5 text-xs leading-snug text-background shadow-sm",
                "origin-[var(--transform-origin)] transition-[opacity,transform] duration-150",
                "data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0",
                "motion-reduce:transition-none",
                className,
              )}
            >
              {content}
              <TooltipPrimitive.Arrow className="flex text-foreground">
                <svg width="10" height="5" viewBox="0 0 10 5" aria-hidden>
                  <path d="M0 0h10L5 5z" fill="currentColor" />
                </svg>
              </TooltipPrimitive.Arrow>
            </TooltipPrimitive.Popup>
          </TooltipPrimitive.Positioner>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
