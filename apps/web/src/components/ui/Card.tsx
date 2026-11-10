// Card owns bounded content and its heading/footer anatomy; Surface owns polymorphic layout panels.
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { surfaceGeometry } from "./surfaceGeometry";

import { cn } from "@/lib/utils";

const cardVariants = cva("ui-surface", {
  variants: {
    variant: {
      default: "",
      panel: "",
      raised: "ui-surface-raised",
      evidence: "",
      warning: "ui-tone-warning",
      success: "ui-tone-success",
      proof: "",
    },
    padding: surfaceGeometry.padding,
    radius: surfaceGeometry.radius,
    selected: { true: "ui-surface-selected" },
  },
  defaultVariants: { variant: "default", padding: "md", radius: "lg" },
});

export interface CardProps
  extends ComponentPropsWithRef<"div">, VariantProps<typeof cardVariants> {}

export function Card({
  variant = "default",
  padding = "md",
  radius = "lg",
  selected,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      data-slot="card"
      data-variant={variant}
      data-padding={padding}
      data-radius={radius}
      data-selected={selected || undefined}
      className={cn(
        cardVariants({ variant, padding, radius, selected }),
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("mb-4 flex flex-col gap-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface CardTitleProps extends ComponentPropsWithRef<"h3"> {
  /** "p" keeps the look without adding a heading to the page outline. */
  as?: "h1" | "h2" | "h3" | "h4" | "p";
}

export function CardTitle({
  as: Component = "h3",
  className,
  children,
  ...props
}: CardTitleProps) {
  return (
    <Component
      data-slot="card-title"
      className={cn(
        "text-base font-semibold leading-snug tracking-normal text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardDescription({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-sm leading-6 text-foreground-secondary", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardFooter({
  className,
  children,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("mt-6 flex flex-wrap items-center gap-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardMetaProps extends ComponentPropsWithRef<"p"> {
  children: ReactNode;
}

export function CardMeta({ className, children, ...props }: CardMetaProps) {
  return (
    <p
      data-slot="card-meta"
      className={cn("eyebrow-strong", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export { cardVariants };
