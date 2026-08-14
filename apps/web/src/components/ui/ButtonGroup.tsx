import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export const ButtonGroup = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<"div">
>(({ className, role = "group", ...props }, ref) => (
  <div
    ref={ref}
    role={role}
    data-slot="button-group"
    className={cn(
      "inline-flex items-stretch [&>[data-slot=button]]:rounded-none [&>[data-slot=button]]:border-r-0",
      "[&>[data-slot=button]:first-child]:rounded-l-button [&>[data-slot=button]:last-child]:rounded-r-button [&>[data-slot=button]:last-child]:border-r",
      className,
    )}
    {...props}
  />
));
ButtonGroup.displayName = "ButtonGroup";
