"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import type { ComponentPropsWithRef } from "react";

import { fieldBase } from "./fieldShared";

import { Check, ChevronDown } from "@/icons";
import { cn } from "@/lib/utils";

const triggerStyles = "ui-input ui-select-trigger";

const popupMotion =
  "origin-[var(--transform-origin)] transition-[opacity,transform,translate,scale] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:scale-[.985] data-[ending-style]:scale-[.985] data-[starting-style]:translate-y-0.5 data-[ending-style]:translate-y-0.5 data-[side=bottom]:data-[starting-style]:-translate-y-0.5 data-[side=bottom]:data-[ending-style]:-translate-y-0.5 data-[side=top]:data-[starting-style]:translate-y-0.5 data-[side=top]:data-[ending-style]:translate-y-0.5 data-[side=left]:data-[starting-style]:translate-x-0.5 data-[side=left]:data-[ending-style]:translate-x-0.5 data-[side=right]:data-[starting-style]:-translate-x-0.5 data-[side=right]:data-[ending-style]:-translate-x-0.5 data-[ending-style]:duration-[calc(var(--bp-motion-micro)_-_30ms)] data-[ending-style]:ease-[var(--bp-ease-exit)] data-[instant]:transition-none motion-reduce:transition-none";

type SelectTriggerProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Trigger>,
  "className"
> & { className?: string };

export function SelectTrigger({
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
        <ChevronDown className="size-4 text-foreground-secondary" aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

type SelectValueProps = ComponentPropsWithRef<typeof SelectPrimitive.Value>;

export function SelectValue({ ref, ...props }: SelectValueProps) {
  return (
    <SelectPrimitive.Value ref={ref} data-slot="select-value" {...props} />
  );
}

type SelectPositionerProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Positioner>,
  "className"
> & { className?: string };

export function SelectPositioner({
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

export function SelectPopup({ className, ref, ...props }: SelectPopupProps) {
  return (
    <SelectPrimitive.Popup
      ref={ref}
      data-slot="select-popup"
      className={cn(
        "max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-control border border-border bg-card p-6 text-foreground shadow-lg",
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

export function SelectItem({
  children,
  className,
  ref,
  ...props
}: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      ref={ref}
      data-slot="select-item"
      className={cn(
        "relative flex cursor-default select-none items-center gap-2 rounded-control py-6 pl-6 pr-6 text-[13px] outline-hidden transition-colors data-[highlighted]:bg-muted/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <span className="mr-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator data-slot="select-item-indicator">
          <Check aria-hidden className="size-4 text-success" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText data-slot="select-item-text">
        {children}
      </SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

type SelectGroupProps = ComponentPropsWithRef<typeof SelectPrimitive.Group>;

export function SelectGroup({ ref, ...props }: SelectGroupProps) {
  return (
    <SelectPrimitive.Group ref={ref} data-slot="select-group" {...props} />
  );
}

type SelectGroupLabelProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.GroupLabel>,
  "className"
> & { className?: string };

export function SelectGroupLabel({
  className,
  ref,
  ...props
}: SelectGroupLabelProps) {
  return (
    <SelectPrimitive.GroupLabel
      ref={ref}
      data-slot="select-group-label"
      className={cn(
        "px-6 py-6 text-xs font-medium text-foreground-secondary",
        className,
      )}
      {...props}
    />
  );
}

type SelectSeparatorProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.Separator>,
  "className"
> & { className?: string };

export function SelectSeparator({
  className,
  ref,
  ...props
}: SelectSeparatorProps) {
  return (
    <SelectPrimitive.Separator
      ref={ref}
      data-slot="select-separator"
      className={cn("-mx-1 my-2 h-px bg-border", className)}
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
