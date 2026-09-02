"use client";

import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { type VariantProps } from "class-variance-authority";
import * as React from "react";

import { Toggle, toggleVariants } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants>
>({
  size: "default",
  variant: "default",
});

type BaseGroupProps = Omit<
  React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive>,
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

const ToggleGroup = React.forwardRef<HTMLDivElement, ToggleGroupProps>(
  (
    {
      className,
      variant,
      size,
      children,
      type = "single",
      value,
      defaultValue,
      onValueChange,
      ...props
    },
    ref,
  ) => {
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
          "inline-flex min-h-10 items-center justify-center gap-0.5 rounded-[var(--bp-radius-selection)] border border-border/80 bg-muted/45 p-1 text-muted-foreground shadow-[inset_0_1px_0_hsl(var(--background)/0.7)]",
          className,
        )}
        {...props}
      >
        <ToggleGroupContext.Provider value={{ variant, size }}>
          {children}
        </ToggleGroupContext.Provider>
      </ToggleGroupPrimitive>
    );
  },
);

ToggleGroup.displayName = "ToggleGroup";

const ToggleGroupItem = React.forwardRef<
  React.ElementRef<typeof Toggle>,
  React.ComponentPropsWithoutRef<typeof Toggle> &
    VariantProps<typeof toggleVariants>
>(({ className, children, variant, size, ...props }, ref) => {
  const context = React.useContext(ToggleGroupContext);

  return (
    <Toggle
      ref={ref}
      className={cn(
        toggleVariants({
          variant: variant ?? context.variant,
          size: size ?? context.size,
        }),
        "relative z-0 rounded-[var(--bp-radius-selection)] data-[pressed]:z-[1]",
        className,
      )}
      {...props}
    >
      {children}
    </Toggle>
  );
});

ToggleGroupItem.displayName = "ToggleGroupItem";

export { ToggleGroup, ToggleGroupItem };
