"use client";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ComponentPropsWithRef } from "react";

import { fieldBase, fieldDescription, fieldLabel } from "./fieldShared";

import { cn } from "@/lib/utils";

export type FieldRootProps = Omit<
  ComponentPropsWithRef<typeof FieldPrimitive.Root>,
  "className"
> & {
  className?: string;
};

function FieldRoot({ className, ref, ...props }: FieldRootProps) {
  return (
    <FieldPrimitive.Root
      ref={ref}
      data-slot="field"
      className={cn("w-full", className)}
      {...props}
    />
  );
}

export type FieldLabelProps = Omit<
  ComponentPropsWithRef<typeof FieldPrimitive.Label>,
  "className"
> & {
  className?: string;
};

function FieldLabel({
  className,
  nativeLabel,
  ref,
  render,
  ...props
}: FieldLabelProps) {
  const renderedElement =
    render ?? (nativeLabel === false ? <span /> : undefined);

  return (
    <FieldPrimitive.Label
      ref={ref}
      data-slot="field-label"
      nativeLabel={nativeLabel}
      render={renderedElement}
      className={cn(fieldLabel, className)}
      {...props}
    />
  );
}

export type FieldDescriptionProps = Omit<
  ComponentPropsWithRef<typeof FieldPrimitive.Description>,
  "className"
> & {
  className?: string;
};

function FieldDescription({ className, ref, ...props }: FieldDescriptionProps) {
  return (
    <FieldPrimitive.Description
      ref={ref}
      data-slot="field-description"
      className={cn(fieldDescription, className)}
      {...props}
    />
  );
}

export type FieldErrorProps = Omit<
  ComponentPropsWithRef<typeof FieldPrimitive.Error>,
  "className"
> & {
  className?: string;
};

function FieldError({ className, ref, ...props }: FieldErrorProps) {
  return (
    <FieldPrimitive.Error
      ref={ref}
      data-slot="field-error"
      role="alert"
      className={cn(fieldDescription, "text-destructive", className)}
      {...props}
    />
  );
}

export type FieldControlProps = Omit<
  ComponentPropsWithRef<typeof FieldPrimitive.Control>,
  "className"
> & {
  className?: string;
};

function FieldControl({ className, ref, ...props }: FieldControlProps) {
  return (
    <FieldPrimitive.Control
      ref={ref}
      data-slot="field-control"
      className={cn(
        "min-h-[var(--bp-control-height)] px-6 py-0",
        fieldBase,
        className,
      )}
      {...props}
    />
  );
}

/**
 * Field owns accessible labeling, support copy, validation, and disabled state.
 * Controls remain independently reusable and automatically join this context.
 */
export const Field = {
  Root: FieldRoot,
  Label: FieldLabel,
  Description: FieldDescription,
  Error: FieldError,
  Control: FieldControl,
} as const;
