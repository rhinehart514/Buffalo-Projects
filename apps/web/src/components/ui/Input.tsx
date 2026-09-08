// Adapted from 21st.dev / Origin UI input (167); Base UI owns field semantics.
"use client";

import { Input as InputPrimitive } from "@base-ui/react/input";
import type { ComponentPropsWithRef, Ref } from "react";

import { fieldBase } from "./fieldShared";

import { cn } from "@/lib/utils";

type BaseInputProps = Omit<
  ComponentPropsWithRef<typeof InputPrimitive>,
  "className" | "ref" | "render"
>;

export interface InputProps extends BaseInputProps {
  className?: string;
  ref?: Ref<HTMLInputElement>;
}

/** A plain Base UI input with Buffalo's field-control treatment. */
export function Input({ className, type, ref, ...props }: InputProps) {
  return (
    <InputPrimitive
      {...props}
      ref={ref}
      data-slot="input"
      type={type}
      className={cn(
        "peer",
        type === "search" &&
          "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none",
        type === "file" &&
          "file:mr-4 file:border-0 file:bg-transparent file:font-medium file:text-foreground",
        fieldBase,
        className,
      )}
    />
  );
}
