/**
 * Button - ordinary product actions and icon controls.
 * Buttons are intentionally solid and quiet. Product surfaces use this one
 * action language instead of route-specific glow, glass, or animated controls.
 */

"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithRef } from "react";

import { AnimatedActionStatusIcon } from "@/icons";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "bp-hover-control group relative inline-flex items-center justify-center whitespace-nowrap",
    "rounded-button font-medium tracking-[-0.01em]",
    "border border-transparent transition-[background-color,border-color,color,opacity,transform,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transform-none motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:cursor-not-allowed disabled:opacity-50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
    "data-[status=pending]:cursor-wait data-[status=success]:border-success/45 data-[status=success]:ring-1 data-[status=success]:ring-success/20",
    "data-[status=success]:duration-[var(--bp-motion-state)] data-[status=success]:ease-[var(--bp-ease-settle)]",
    // SVG handling - ensures icons stay inline
    "[&_svg]:shrink-0 [&_svg]:inline-flex [&_svg]:items-center [&_svg]:justify-center",
  ],
  {
    variants: {
      variant: {
        primary:
          "border-primary bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
        continuation:
          "rounded-full border-transparent bg-[var(--bp-signal-active)] text-[var(--bp-on-signal)] shadow-[inset_0_1px_var(--bp-surface-highlight),0_1px_2px_var(--bp-border-soft)] hover:!translate-y-0 hover:bg-[var(--bp-signal-selected)] active:!scale-[0.97] data-[status=success]:border-transparent data-[status=success]:ring-0",
        secondary:
          "border-border bg-secondary text-secondary-foreground shadow-[inset_0_1px_var(--bp-surface-highlight)] hover:bg-accent hover:text-accent-foreground",
        outline:
          "border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground",
        ghost:
          "text-foreground-secondary hover:bg-accent hover:text-accent-foreground",
        destructive:
          "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90",
        link: "bp-hover-link !transform-none border-none bg-transparent px-0 text-foreground-secondary underline decoration-foreground-secondary/30 underline-offset-4 hover:text-foreground hover:decoration-foreground/50",
      },
      size: {
        // Canonical 3 + icons. Fine-pointer controls stay spatially efficient,
        // while every coarse-pointer target retains the 44px floor.
        sm: "h-9 px-3.5 text-[0.8125rem] gap-2 [&_svg]:size-4 pointer-coarse:min-h-11",
        md: "h-10 px-4 text-sm gap-2 [&_svg]:size-4 pointer-coarse:min-h-11",
        lg: "h-11 px-5 text-[0.9375rem] gap-2 [&_svg]:size-5",
        icon: "size-10 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        "icon-sm":
          "size-9 px-0 [&_svg]:size-4 pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        // Product compositions such as result rows own their internal geometry.
        content: "h-auto min-w-0 p-0",
      },
    },
    compoundVariants: [
      // Link ignores box sizing — it is inline text.
      { variant: "link", size: "sm", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "md", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "lg", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "icon", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "icon-sm", className: "h-auto p-0 gap-1.5" },
      { variant: "link", size: "content", className: "h-auto p-0 gap-1.5" },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonVariant = NonNullable<
  VariantProps<typeof buttonVariants>["variant"]
>;
type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;
type ButtonStatus = "idle" | "pending" | "success";

interface ButtonProps extends Omit<
  ComponentPropsWithRef<"button">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /**
   * Resolve an action's visual feedback without adding a second success flag.
   * Omit this (or use `idle`) for the resting state; `pending` is disabled and
   * `success` is a short-lived, externally controlled confirmation state.
   */
  status?: ButtonStatus;
}

interface ButtonLinkProps extends Omit<
  ComponentPropsWithRef<"a">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Compose a framework link without replacing its native link semantics. */
  render?: useRender.RenderProp;
}

export function Button({
  variant = "primary",
  size = "md",
  status,
  children,
  className,
  disabled,
  type,
  ref,
  ...props
}: ButtonProps) {
  const resolvedStatus = status === "idle" ? undefined : status;
  const isPending = resolvedStatus === "pending";
  const isDisabled = disabled || isPending;

  const baseClassName = cn(buttonVariants({ variant, size }), className);

  // Keep the action's label and intrinsic width untouched while its real
  // pending state resolves into confirmation.
  const statusIndicator = resolvedStatus ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 inline-flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-current"
    >
      <AnimatedActionStatusIcon status={resolvedStatus} className="size-4" />
    </span>
  ) : null;

  const statusContent = (
    <>
      <span
        className={cn(
          "inline-flex items-center gap-[inherit] transition-opacity duration-[var(--bp-motion-micro)] motion-reduce:transition-none",
          resolvedStatus && "opacity-0",
        )}
      >
        {children}
      </span>
      {statusIndicator}
    </>
  );

  return (
    <ButtonPrimitive
      {...props}
      ref={ref}
      className={baseClassName}
      data-slot="button"
      data-status={resolvedStatus}
      aria-busy={isPending || undefined}
      disabled={isDisabled}
      type={type ?? "button"}
    >
      {resolvedStatus ? statusContent : children}
    </ButtonPrimitive>
  );
}

/**
 * A semantic link with Buffalo's button treatment.
 *
 * Base UI Button intentionally preserves button semantics even when its
 * element changes. Links therefore use their own primitive and only share the
 * visual recipe.
 */
export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  render,
  ref,
  ...props
}: ButtonLinkProps) {
  return useRender({
    defaultTagName: "a",
    render,
    ref,
    props: {
      ...props,
      className: cn(buttonVariants({ variant, size }), className),
      "data-slot": "button-link",
    },
  });
}

export type { ButtonLinkProps, ButtonProps };
