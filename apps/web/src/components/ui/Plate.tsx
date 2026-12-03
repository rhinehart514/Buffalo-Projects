// Plate is the one object container: a card, white on a 1px line with the
// 16px card curve. The variant is its fill; geometry (padding, radius) is a
// separate axis on the plane variants.
import { cva, type VariantProps } from "class-variance-authority";
import { createElement } from "react";
import type { ComponentPropsWithRef, ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

const plateVariants = cva("", {
  variants: {
    variant: {
      /** A white card on a 1px line. */
      surface: "ui-surface",
      /** Kept for callers; renders as the card (cards carry no shadow). */
      raised: "ui-surface ui-surface-raised",
      /** The card in the soft signal, on the selected line: what is chosen. */
      selected: "ui-surface ui-surface-selected",
      warning: "ui-surface ui-tone-warning",
      success: "ui-surface ui-tone-success",
      /**
       * A floating sheet: white, the floating shadow, the card curve, 28px
       * inset and its contents stacked 24px apart. Its geometry is fixed, so
       * `padding` and `radius` do not apply.
       */
      floating: "ui-plate-floating",
    },
  },
  defaultVariants: { variant: "surface" },
});

type PlateVariant = NonNullable<VariantProps<typeof plateVariants>["variant"]>;
type PlatePadding = "none" | "xs" | "sm" | "md" | "lg" | "xl";
type PlateRadius = "sm" | "md" | "lg" | "xl";

type PlateOwnProps<T extends ElementType> = {
  as?: T;
  variant?: PlateVariant;
  /** none 0, xs 8, sm 16, md and lg 24, xl 32. */
  padding?: PlatePadding;
  /** sm is the control curve (8); md, lg and xl the card curve (16). */
  radius?: PlateRadius;
  children?: ReactNode;
};

export type PlateProps<T extends ElementType = "div"> = PlateOwnProps<T> &
  Omit<ComponentPropsWithRef<T>, keyof PlateOwnProps<T>>;

/** The class string for a plate, for elements that cannot render one. */
export function plateClassName({
  variant = "surface",
}: {
  variant?: PlateVariant;
} = {}) {
  return plateVariants({ variant });
}

export function Plate<T extends ElementType = "div">({
  as,
  variant = "surface",
  padding = "md",
  radius = "md",
  className,
  children,
  ...props
}: PlateProps<T>) {
  const plane = variant !== "floating";
  return createElement(
    as ?? "div",
    {
      "data-slot": "plate",
      "data-variant": variant,
      "data-padding": plane ? padding : undefined,
      "data-radius": plane ? radius : undefined,
      className: cn(plateVariants({ variant }), className),
      ...props,
    },
    children,
  );
}

export function PlateHeader({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-slot="plate-header"
      className={cn("mb-4 flex flex-col gap-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface PlateTitleProps extends ComponentPropsWithRef<"h3"> {
  /** "p" keeps the look without adding a heading to the page outline. */
  as?: "h1" | "h2" | "h3" | "h4" | "p";
}

export function PlateTitle({
  as: Component = "h3",
  className,
  children,
  ...props
}: PlateTitleProps) {
  return (
    <Component
      data-slot="plate-title"
      className={cn(
        "text-body font-medium leading-ui tracking-normal text-ink",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function PlateDescription({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"p">) {
  return (
    <p
      data-slot="plate-description"
      className={cn("text-body leading-body text-ink-2", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export function PlateContent({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-slot="plate-content"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function PlateFooter({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-slot="plate-footer"
      className={cn("mt-6 flex flex-wrap items-center gap-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function PlateMeta({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"p">) {
  return (
    <p
      data-slot="plate-meta"
      className={cn("eyebrow-strong", className)}
      {...props}
    >
      {children}
    </p>
  );
}
