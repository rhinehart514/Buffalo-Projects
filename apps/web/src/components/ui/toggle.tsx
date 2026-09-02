"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const toggleVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-control border border-transparent text-sm font-medium ring-offset-background transition-[background-color,border-color,color,box-shadow,opacity] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] hover:bg-muted hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98] active:transition-none motion-reduce:active:scale-100 motion-reduce:transition-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[pressed]:border-[var(--bp-border-signal)] data-[pressed]:bg-[var(--bp-signal-surface)] data-[pressed]:text-[var(--bp-signal-ink)] data-[pressed]:shadow-[inset_0_1px_0_var(--bp-surface-highlight),0_1px_2px_color-mix(in_srgb,var(--bp-signal-active)_12%,transparent)] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline:
          "border border-input bg-transparent hover:bg-accent hover:text-accent-foreground",
      },
      size: {
        default: "h-10 min-w-10 px-3 pointer-coarse:min-h-11",
        sm: "h-9 min-w-9 px-2.5 pointer-coarse:min-h-11",
        lg: "h-11 min-w-11 px-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const Toggle = React.forwardRef<
  React.ElementRef<typeof TogglePrimitive>,
  React.ComponentPropsWithoutRef<typeof TogglePrimitive> &
    VariantProps<typeof toggleVariants>
>(({ className, variant, size, ...props }, ref) => (
  <TogglePrimitive
    ref={ref}
    data-slot="toggle"
    className={cn(toggleVariants({ variant, size, className }))}
    {...props}
  />
));

Toggle.displayName = "Toggle";

export { Toggle, toggleVariants };
