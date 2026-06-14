"use client";

import { m } from "framer-motion";
import { ArrowRight } from "lucide-react";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

type ActionButtonVariant = "primary" | "secondary";

export interface ActionButtonProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  | "onAnimationEnd"
  | "onAnimationIteration"
  | "onAnimationStart"
  | "onDrag"
  | "onDragEnd"
  | "onDragStart"
> {
  variant?: ActionButtonVariant;
  icon?: ReactNode;
  isLoading?: boolean;
}

const variantStyles: Record<ActionButtonVariant, string> = {
  primary: "bg-muted/45 text-foreground ring-border hover:ring-border-hover",
  secondary:
    "bg-transparent text-foreground-secondary ring-border hover:text-foreground hover:ring-border-hover",
};

const fillStyles: Record<ActionButtonVariant, string> = {
  primary: "bg-foreground text-background",
  secondary: "bg-foreground text-background",
};

export const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(
  (
    {
      children,
      className,
      icon = <ArrowRight aria-hidden className="size-5" />,
      variant = "primary",
      isLoading = false,
      disabled,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <m.button
        ref={ref}
        className={cn(
          "group relative inline-flex min-h-12 min-w-40 cursor-pointer items-center overflow-hidden rounded-full px-1 pr-5",
          "text-sm font-medium ring-1 transition-[color,background-color,box-shadow] duration-200",
          "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50",
          variantStyles[variant],
          className,
        )}
        disabled={isDisabled}
        whileTap={isDisabled ? undefined : { scale: 0.96 }}
        transition={ANIMATIONS.transition.micro}
        {...props}
      >
        <span
          aria-hidden
          className={cn(
            "absolute left-1 top-1/2 size-10 -translate-y-1/2 rounded-full transition-[width] duration-300 ease-out group-hover:w-[calc(100%-0.5rem)]",
            fillStyles[variant],
          )}
        />
        <span className="relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-background transition-transform duration-300 ease-out group-hover:translate-x-1">
          {icon}
        </span>
        <span className="relative z-10 ml-3 whitespace-nowrap transition-colors duration-300 group-hover:text-background">
          {children}
        </span>
      </m.button>
    );
  },
);

ActionButton.displayName = "ActionButton";
