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
            className="mt-0 block text-[13px] leading-5 text-foreground-secondary"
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
    "ui-choice",
    indicatorPosition === "end" ? "ui-choice-end" : "ui-choice-start",
  );
}

function indicatorClassName(indicatorPosition: IndicatorPosition) {
  return cn(
    "ui-choice-indicator",
    indicatorPosition === "end" ? "self-center" : "self-start",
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
        "size-3 rounded-control",
      )}
    >
      <RadioPrimitive.Indicator className="size-1.5 rounded-control bg-[var(--bp-signal-active)]" />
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
