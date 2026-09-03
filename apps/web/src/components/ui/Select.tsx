"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import type { ComponentPropsWithRef } from "react";

import { Check, ChevronDown } from "@/icons";
import { cn } from "@/lib/utils";

const triggerStyles = cn(
  "flex h-11 w-full items-center justify-between gap-2 rounded-input sm:h-9 pointer-coarse:h-11",
  "border border-input bg-background px-4 text-left text-base text-foreground sm:text-[0.9375rem]",
  "transition-[background-color,border-color,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none hover:border-border-hover",
  "focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
  "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
  "data-[invalid]:border-destructive/60 data-[invalid]:focus-visible:border-destructive data-[invalid]:focus-visible:ring-destructive/35",
);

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
        "max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-dialog border border-border bg-card p-1.5 text-foreground shadow-lg",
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
        "relative flex cursor-default select-none items-center gap-2 rounded-control py-2 pl-8 pr-3 text-[13px] outline-hidden transition-colors data-[highlighted]:bg-muted/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <span className="absolute left-2 flex size-3.5 items-center justify-center">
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
        "px-3 py-2 text-xs font-medium text-foreground-secondary",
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
      className={cn("-mx-1 my-1 h-px bg-border", className)}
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
