import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export const InputGroup = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="input-group"
    className={cn(
      "group/input-group flex min-h-9 min-w-0 items-stretch overflow-hidden rounded-input border border-input bg-background",
      "focus-within:border-foreground-secondary focus-within:ring-1 focus-within:ring-foreground/20",
      className,
    )}
    {...props}
  />
));
InputGroup.displayName = "InputGroup";

export const InputGroupAddon = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="input-group-addon"
    className={cn(
      "flex shrink-0 items-center border-r border-border px-3 text-xs text-foreground-secondary last:border-l last:border-r-0",
      className,
    )}
    {...props}
  />
));
InputGroupAddon.displayName = "InputGroupAddon";

export const InputGroupInput = forwardRef<
  HTMLInputElement,
  ComponentPropsWithoutRef<"input">
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    data-slot="input-group-input"
    className={cn(
      "min-w-0 flex-1 bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-foreground-secondary/55",
      className,
    )}
    {...props}
  />
));
InputGroupInput.displayName = "InputGroupInput";
