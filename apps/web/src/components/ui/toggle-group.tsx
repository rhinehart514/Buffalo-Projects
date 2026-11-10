// ToggleGroup keeps a bordered single/multiple layout; FilterToggleGroup owns wrapped single-value filters.
"use client";

import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { type VariantProps } from "class-variance-authority";
import * as React from "react";

import { Toggle, toggleVariants } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants>
>({
  size: "md",
  variant: "default",
});

type BaseGroupProps = Omit<
  React.ComponentProps<typeof ToggleGroupPrimitive>,
  "defaultValue" | "multiple" | "onValueChange" | "value"
> &
  VariantProps<typeof toggleVariants>;

type SingleGroupProps = BaseGroupProps & {
  type?: "single";
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

type MultipleGroupProps = BaseGroupProps & {
  type: "multiple";
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
};

type ToggleGroupProps = SingleGroupProps | MultipleGroupProps;

function ToggleGroup({
  className,
  variant,
  size,
  children,
  type = "single",
  value,
  defaultValue,
  onValueChange,
  ref,
  ...props
}: ToggleGroupProps) {
  const multiple = type === "multiple";
  const normalizedValue =
    value === undefined ? undefined : Array.isArray(value) ? value : [value];
  const normalizedDefaultValue =
    defaultValue === undefined
      ? undefined
      : Array.isArray(defaultValue)
        ? defaultValue
        : [defaultValue];

  return (
    <ToggleGroupPrimitive
      ref={ref}
      multiple={multiple}
      value={normalizedValue}
      defaultValue={normalizedDefaultValue}
      onValueChange={(nextValue) => {
        if (multiple) {
          (onValueChange as MultipleGroupProps["onValueChange"])?.(nextValue);
          return;
        }
        (onValueChange as SingleGroupProps["onValueChange"])?.(
          nextValue[0] ?? "",
        );
      }}
      data-slot="toggle-group"
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-0 rounded-control border border-border/80 bg-muted/45 p-6 text-muted-foreground shadow-[inset_0_1px_0_hsl(var(--background)/0.7)]",
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

type ToggleGroupItemProps = React.ComponentProps<typeof Toggle> &
  VariantProps<typeof toggleVariants>;

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ref,
  ...props
}: ToggleGroupItemProps) {
  const context = React.use(ToggleGroupContext);

  return (
    <Toggle
      ref={ref}
      className={cn(
        toggleVariants({
          variant: variant ?? context.variant,
          size: size ?? context.size,
        }),
        "relative z-0 rounded-control data-[pressed]:z-[1]",
        className,
      )}
      {...props}
    >
      {children}
    </Toggle>
  );
}

export { ToggleGroup, ToggleGroupItem };
