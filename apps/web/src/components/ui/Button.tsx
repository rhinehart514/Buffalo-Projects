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

import { Key } from "./Key";

import { AnimatedActionStatusIcon } from "@/icons";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "ui-action group/button inline-flex items-center justify-center whitespace-normal text-body font-medium [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      // Each variant's material lives in styles/component-foundation.css,
      // keyed on `data-variant`, so the recipe has one source. `surface`
      // opts out for bespoke material that supplies its own treatment.
      variant: {
        surface: "",
        primary: "",
        continuation: "",
        destructive: "",
        outline: "",
        secondary: "",
        ghost: "",
        link: "",
        // The profile's one move and its quiet pair. Their material still
        // lives in src/profile/Instrument.module.css (beside the links that
        // share it), keyed on `data-variant`, until that sheet is split.
        move: "",
        "move-quiet": "",
      },
      size: {
        // A 24px action inside a dense 32px row (the Grid).
        xs: "ui-size-xs",
        sm: "ui-size-sm",
        md: "ui-size-md",
        lg: "ui-size-lg",
        icon: "ui-action-icon",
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
  /** Move variants: the key that does this from anywhere, shown in the button. */
  hint?: string | undefined;
  /**
   * Move variants: what it is doing, in a word, while it does it ("Sending"). The word
   * takes the label's place, the button is disabled and marked
   * `data-pending`.
   */
  working?: string | undefined;
  /**
   * The longest label this button swaps to ("Copied", "Copy link"). The
   * button keeps room for it, so a swap never moves what sits beside it.
   */
  widest?: string | undefined;
  /**
   * The end of a labelled button that holds its icon. That side takes 2px
   * less padding, since the glyph's own room makes equal padding look wider.
   */
  icon?: "start" | "end" | undefined;
}

interface ButtonLinkProps extends Omit<
  ComponentPropsWithRef<"a">,
  "onDrag" | "onDragStart" | "onDragEnd"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Compose a framework link without replacing its native link semantics. */
  render?: useRender.RenderProp;
  /** As Button's `icon`: the end that holds the icon. */
  icon?: "start" | "end" | undefined;
}

function isTextLabel(children: ReactNode): children is string {
  return typeof children === "string";
}

/**
 * Every label the button can show, stacked in one cell; only `shown` is
 * visible, so the button is always as wide as the widest of them.
 */
function HeldLabel({
  shown,
  held,
}: {
  shown: ReactNode;
  held: ReadonlyArray<ReactNode>;
}) {
  return (
    <span className="ui-held-label">
      <span>{shown}</span>
      {held.map((label, index) => (
        <span key={index} aria-hidden="true" data-held>
          {label}
        </span>
      ))}
    </span>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  status,
  hint,
  working,
  widest,
  icon,
  children,
  className,
  disabled,
  type,
  ref,
  ...props
}: ButtonProps) {
  if (variant === "move" || variant === "move-quiet") {
    return (
      <MoveButton
        {...props}
        ref={ref}
        quiet={variant === "move-quiet"}
        small={size === "sm"}
        hint={hint}
        working={working}
        widest={widest}
        className={className}
        disabled={disabled}
        type={type}
      >
        {children}
      </MoveButton>
    );
  }
  const resolvedStatus = status === "idle" ? undefined : status;
  const isPending = resolvedStatus === "pending";
  const isDisabled = disabled || isPending;

  const baseClassName =
    variant === "surface"
      ? className
      : cn(buttonVariants({ variant, size }), className);
  const label =
    widest === undefined ? (
      children
    ) : (
      <HeldLabel shown={children} held={[widest]} />
    );

  // Keep the caller's label readable while the indicator enters its own slot.
  const statusContent = (
    <>
      <span className="ui-action-label">{label}</span>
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
      data-icon={icon}
      data-status={resolvedStatus}
      aria-busy={isPending || props["aria-busy"] || undefined}
      disabled={isDisabled}
      type={type ?? "button"}
    >
      {status !== undefined ||
      (isTextLabel(children) &&
        (variant === "primary" || variant === "continuation"))
        ? statusContent
        : label}
    </ButtonPrimitive>
  );
}

/**
 * The move variants: a native button, so nothing the behavior primitive adds
 * (its data-disabled fade, the [data-slot] face) touches the profile's
 * material. Exactly the element the profile's `Move` drew.
 */
function MoveButton({
  quiet,
  small,
  hint,
  working,
  widest,
  children,
  disabled,
  type,
  ...props
}: Omit<ButtonProps, "variant" | "size" | "status"> & {
  quiet: boolean;
  small: boolean;
}) {
  return (
    <button
      type={type ?? "button"}
      {...props}
      data-variant={quiet ? "move-quiet" : "move"}
      data-size={small ? "small" : undefined}
      data-pending={working ? "" : undefined}
      disabled={disabled === true || Boolean(working)}
    >
      {working === undefined && widest === undefined ? (
        children
      ) : (
        // The working word takes the label's place without resizing it.
        <HeldLabel
          shown={working ?? children}
          held={[
            ...(working === undefined ? [] : [children]),
            ...(widest === undefined ? [] : [widest]),
          ]}
        />
      )}
      {hint && !working ? (
        <Key on={quiet ? undefined : "blue"}>{hint}</Key>
      ) : null}
    </button>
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
  icon,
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
      "data-icon": icon,
    },
  });
}

export type { ButtonLinkProps, ButtonProps };
