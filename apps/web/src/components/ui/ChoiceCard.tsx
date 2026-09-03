"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import type { RadioRootProps } from "@base-ui/react/radio";
import {
  RadioGroup as RadioGroupPrimitive,
  type RadioGroupProps as BaseRadioGroupProps,
} from "@base-ui/react/radio-group";
import type { ComponentProps, ReactNode } from "react";

import { Check } from "@/icons";
import { cn } from "@/lib/utils";

type IndicatorPosition = "start" | "end";

interface ChoiceContentProps {
  title: ReactNode;
  description?: ReactNode;
  indicator: ReactNode;
  indicatorPosition: IndicatorPosition;
}

function ChoiceContent({
  title,
  description,
  indicator,
  indicatorPosition,
}: ChoiceContentProps) {
  return (
    <>
      {indicatorPosition === "start" ? indicator : null}
      <span data-slot="choice-card-content" className="min-w-0 flex-1">
        <span
          data-slot="choice-card-title"
          className="block text-[14px] font-semibold text-foreground"
        >
          {title}
        </span>
        {description ? (
          <span
            data-slot="choice-card-description"
            className="mt-0.5 block text-[13px] leading-5 text-foreground-secondary"
          >
            {description}
          </span>
        ) : null}
      </span>
      {indicatorPosition === "end" ? indicator : null}
    </>
  );
}

function choiceCardClassName(indicatorPosition: IndicatorPosition) {
  return cn(
    "group bp-hover-surface focus-blue flex w-full cursor-pointer rounded-panel border px-4 py-3 text-left",
    "transition-[background-color,border-color,color,box-shadow,opacity] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
    indicatorPosition === "end"
      ? "items-center justify-between gap-3"
      : "items-start gap-3",
    "border-border bg-transparent text-foreground-secondary hover:border-border-hover hover:text-foreground",
    "data-[checked]:border-[var(--bp-border-signal)] data-[checked]:bg-[var(--bp-signal-surface)] data-[checked]:text-foreground data-[checked]:ring-1 data-[checked]:ring-[var(--bp-border-signal)] data-[checked]:shadow-[inset_0_1px_0_var(--bp-surface-highlight)]",
    "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60",
  );
}

function indicatorClassName(indicatorPosition: IndicatorPosition) {
  return cn(
    "flex shrink-0 items-center justify-center border border-foreground-secondary bg-transparent",
    "transition-[background-color,border-color,box-shadow,color] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
    "group-data-[checked]:border-[var(--bp-signal-active)] group-data-[checked]:bg-[var(--bp-signal-surface)] group-data-[checked]:text-[var(--bp-signal-ink)] group-data-[checked]:shadow-[0_1px_2px_color-mix(in_srgb,var(--bp-signal-active)_18%,transparent)]",
    indicatorPosition === "end" ? "mt-0" : "mt-1",
  );
}

export type RadioChoiceGroupProps<Value> = BaseRadioGroupProps<Value>;

/** Owns the value and keyboard semantics for a set of RadioChoiceCards. */
export function RadioChoiceGroup<Value>({
  className,
  ...props
}: RadioChoiceGroupProps<Value>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-choice-group"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  );
}

export interface RadioChoiceCardProps<Value> extends Omit<
  RadioRootProps<Value>,
  "children" | "title"
> {
  title: ReactNode;
  description?: ReactNode;
  indicatorPosition?: IndicatorPosition;
}

/** A single-choice card. Must be used inside RadioChoiceGroup. */
export function RadioChoiceCard<Value>({
  title,
  description,
  indicatorPosition = "start",
  className,
  ...props
}: RadioChoiceCardProps<Value>) {
  const indicator = (
    <span
      aria-hidden
      data-slot="radio-choice-card-indicator"
      className={cn(
        indicatorClassName(indicatorPosition),
        "size-3 rounded-full",
      )}
    >
      <RadioPrimitive.Indicator className="size-1.5 rounded-full bg-[var(--bp-signal-active)]" />
    </span>
  );

  return (
    <RadioPrimitive.Root
      data-slot="radio-choice-card"
      className={cn(choiceCardClassName(indicatorPosition), className)}
      {...props}
    >
      <ChoiceContent
        title={title}
        description={description}
        indicator={indicator}
        indicatorPosition={indicatorPosition}
      />
    </RadioPrimitive.Root>
  );
}

export interface CheckboxChoiceCardProps extends Omit<
  ComponentProps<typeof CheckboxPrimitive.Root>,
  "children" | "title"
> {
  title: ReactNode;
  description?: ReactNode;
  indicatorPosition?: IndicatorPosition;
}

/** A multi-choice card backed by Base UI Checkbox semantics. */
export function CheckboxChoiceCard({
  title,
  description,
  indicatorPosition = "start",
  className,
  ...props
}: CheckboxChoiceCardProps) {
  const indicator = (
    <span
      aria-hidden
      data-slot="checkbox-choice-card-indicator"
      className={cn(indicatorClassName(indicatorPosition), "size-4 rounded")}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center">
        <Check aria-hidden className="size-3" strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </span>
  );

  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox-choice-card"
      className={cn(choiceCardClassName(indicatorPosition), className)}
      {...props}
    >
      <ChoiceContent
        title={title}
        description={description}
        indicator={indicator}
        indicatorPosition={indicatorPosition}
      />
    </CheckboxPrimitive.Root>
  );
}
