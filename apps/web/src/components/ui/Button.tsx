/**
 * Button - ordinary product actions and icon controls.
 * Buttons are intentionally solid and quiet. Product surfaces use this one
 * action language instead of route-specific glow, glass, or animated controls.
 */

"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { AnimatedActionStatusIcon } from "@/icons";
import { cn } from "@/lib/utils";

// shadcn base-nova foundation with Origin UI (21st.dev 143) action hierarchy.
// Buffalo retains its public variants, status behavior and 24px geometry.
export const buttonVariants = cva(
  "ui-action group/button inline-flex items-center justify-center whitespace-normal text-sm font-medium transition-colors outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Bespoke material surfaces supply their own complete CSS treatment.
        // Keep their native layout while retaining the owned behavior boundary.
        surface: "",
        primary:
          "bg-primary text-primary-foreground hover:bg-[hsl(var(--primary-hover))]",
        continuation:
          "bg-primary text-primary-foreground hover:bg-[hsl(var(--primary-hover))]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-input bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "bg-transparent text-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        link: "bg-transparent text-foreground underline-offset-4 hover:underline",
      },
      size: {
        sm: "ui-size-sm",
        md: "ui-size-md",
        lg: "ui-size-lg",
        icon: "ui-action-icon",
        "icon-sm": "ui-action-icon",
        content: "ui-action-content",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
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

function isTextLabel(children: ReactNode): children is string {
  return typeof children === "string";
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

  const baseClassName =
    variant === "surface"
      ? className
      : cn(buttonVariants({ variant, size }), className);

  // Keep the caller's label readable while the indicator enters its own slot.
  const statusContent = (
    <>
      <span className="ui-action-label">{children}</span>
      <span className="ui-action-status" aria-hidden="true">
        {resolvedStatus ? (
          <AnimatedActionStatusIcon
            status={resolvedStatus}
            className="size-4"
          />
        ) : null}
      </span>
    </>
  );

  return (
    <ButtonPrimitive
      {...props}
      ref={ref}
      className={baseClassName}
      data-slot="button"
      data-variant={variant}
      data-status={resolvedStatus}
      aria-busy={isPending || props["aria-busy"] || undefined}
      disabled={isDisabled}
      type={type ?? "button"}
    >
      {status !== undefined ||
      (isTextLabel(children) &&
        (variant === "primary" || variant === "continuation"))
        ? statusContent
        : children}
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
      "data-variant": variant,
    },
  });
}

export type { ButtonLinkProps, ButtonProps };
