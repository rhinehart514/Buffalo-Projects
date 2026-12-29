"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import type { ComponentPropsWithRef } from "react";

import { fieldBase } from "./fieldShared";
import { popupMotion } from "./fieldShared";

import { Check, ChevronDown } from "@/icons";
import { cn } from "@/lib/utils";

const triggerStyles = "ui-input ui-select-trigger";

type SelectTriggerProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Trigger>,
  "className"
> & { className?: string };

function SelectTrigger({
  children,
  className,
  ref,
  ...props
}: SelectTriggerProps) {
  return (
    <SelectPrimitive.Trigger
      ref={ref}
      data-slot="select-trigger"
      className={cn(triggerStyles, className)}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="shrink-0" data-slot="select-icon">
        <ChevronDown className="size-4 text-ink-2" aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

type SelectValueProps = ComponentPropsWithRef<typeof SelectPrimitive.Value>;

function SelectValue({ ref, ...props }: SelectValueProps) {
  return (
    <SelectPrimitive.Value ref={ref} data-slot="select-value" {...props} />
  );
}

type SelectPositionerProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Positioner>,
  "className"
> & { className?: string };

function SelectPositioner({
  className,
  ref,
  sideOffset = 6,
  ...props
}: SelectPositionerProps) {
  return (
    <SelectPrimitive.Positioner
      ref={ref}
      data-slot="select-positioner"
      sideOffset={sideOffset}
      className={cn("z-50 data-[instant]:transition-none", className)}
      {...props}
    />
  );
}

type SelectPopupProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Popup>,
  "className"
> & { className?: string };

function SelectPopup({ className, ref, ...props }: SelectPopupProps) {
  return (
    <SelectPrimitive.Popup
      ref={ref}
      data-slot="select-popup"
      className={cn(
        "max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto",
        popupMotion,
        className,
      )}
      {...props}
    />
  );
}

type SelectItemProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Item>,
  "className"
> & { className?: string };

function SelectItem({ children, className, ref, ...props }: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      ref={ref}
      data-slot="select-item"
      className={cn(
        "relative flex cursor-default select-none items-center outline-hidden transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <span className="mr-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator data-slot="select-item-indicator">
          <Check aria-hidden className="size-4 text-link" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText data-slot="select-item-text">
        {children}
      </SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

type SelectGroupProps = ComponentPropsWithRef<typeof SelectPrimitive.Group>;

function SelectGroup({ ref, ...props }: SelectGroupProps) {
  return (
    <SelectPrimitive.Group ref={ref} data-slot="select-group" {...props} />
  );
}

type SelectGroupLabelProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.GroupLabel>,
  "className"
> & { className?: string };

function SelectGroupLabel({ className, ref, ...props }: SelectGroupLabelProps) {
  return (
    <SelectPrimitive.GroupLabel
      ref={ref}
      data-slot="select-group-label"
      className={cn("px-6 py-6 text-meta font-medium text-ink-2", className)}
      {...props}
    />
  );
}

type SelectSeparatorProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Separator>,
  "className"
> & { className?: string };

function SelectSeparator({ className, ref, ...props }: SelectSeparatorProps) {
  return (
    <SelectPrimitive.Separator
      ref={ref}
      data-slot="select-separator"
      className={cn(className)}
      {...props}
    />
  );
}

export const Select = {
  Root: SelectPrimitive.Root,
  Trigger: SelectTrigger,
  Value: SelectValue,
  Portal: SelectPrimitive.Portal,
  Positioner: SelectPositioner,
  Popup: SelectPopup,
  Group: SelectGroup,
  GroupLabel: SelectGroupLabel,
  Item: SelectItem,
  Separator: SelectSeparator,
} as const;

/** Native select for ordinary forms, with the same owned field treatment. */
export function NativeSelect({
  className,
  ref,
  ...props
}: ComponentPropsWithRef<"select">) {
  return (
    <select
      {...props}
      ref={ref}
      data-slot="native-select"
      className={cn(fieldBase, className)}
    />
  );
}
