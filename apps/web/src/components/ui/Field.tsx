import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export const Field = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="field"
    className={cn("grid min-w-0 gap-2", className)}
    {...props}
  />
));
Field.displayName = "Field";

export const FieldLabel = forwardRef<
  HTMLLabelElement,
  ComponentPropsWithoutRef<"label">
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    data-slot="field-label"
    className={cn("text-sm font-medium leading-5 text-foreground", className)}
    {...props}
  />
));
FieldLabel.displayName = "FieldLabel";

export const FieldDescription = forwardRef<
  HTMLParagraphElement,
  ComponentPropsWithoutRef<"p">
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    data-slot="field-description"
    className={cn("text-xs leading-5 text-foreground-secondary", className)}
    {...props}
  />
));
FieldDescription.displayName = "FieldDescription";

export const FieldError = forwardRef<
  HTMLParagraphElement,
  ComponentPropsWithoutRef<"p">
>(({ className, role = "alert", ...props }, ref) => (
  <p
    ref={ref}
    role={role}
    data-slot="field-error"
    className={cn("text-xs leading-5 text-destructive", className)}
    {...props}
  />
));
FieldError.displayName = "FieldError";

export const FieldGroup = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="field-group"
    className={cn("grid gap-5", className)}
    {...props}
  />
));
FieldGroup.displayName = "FieldGroup";
