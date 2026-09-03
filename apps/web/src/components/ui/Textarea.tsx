"use client";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ComponentPropsWithRef } from "react";

import { fieldBase } from "./fieldShared";

import { cn } from "@/lib/utils";

export type TextareaProps = ComponentPropsWithRef<"textarea">;

/** A plain textarea control that participates in a surrounding Base UI Field. */
export function Textarea({ className, ref, ...props }: TextareaProps) {
  return (
    <FieldPrimitive.Control
      render={
        <textarea
          {...props}
          ref={ref}
          data-slot="textarea"
          className={cn(fieldBase, "resize-none px-4 py-3", className)}
        />
      }
    />
  );
}
