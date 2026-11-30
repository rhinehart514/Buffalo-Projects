// Toggle owns pressed controls; variants retain the existing plain, filter, and chip treatments.
"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

const toggleVariants = cva("ui-selection", {
  variants: {
    variant: {
      default: "",
      outline: "ui-selection-outline",
      filter: "h-auto p-6",
      chip: "ui-tag h-auto p-6",
    },
    size: { sm: "ui-size-sm", md: "ui-size-md" },
  },
  compoundVariants: [{ variant: "filter", size: "md", class: "text-body" }],
  defaultVariants: { variant: "default", size: "md" },
});

type ToggleProps = Omit<ComponentProps<typeof TogglePrimitive>, "className"> &
  VariantProps<typeof toggleVariants> & { className?: string };

function Toggle({
  className,
  variant = "default",
  size = variant === "chip" ? "sm" : "md",
  type = "button",
  ...props
}: ToggleProps) {
  return (
    <TogglePrimitive
      data-slot={
        variant === "filter"
          ? "filter-toggle"
          : variant === "chip"
            ? "toggle-chip"
            : "toggle"
      }
      type={type}
      className={cn(toggleVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
