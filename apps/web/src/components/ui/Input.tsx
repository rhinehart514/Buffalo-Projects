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
export function Input({ className, ref, ...props }: InputProps) {
  return (
    <InputPrimitive
      {...props}
      ref={ref}
      data-slot="input"
      className={cn(
        "peer h-11 px-4 py-0 sm:h-9 pointer-coarse:h-11",
        fieldBase,
        className,
      )}
    />
  );
}
