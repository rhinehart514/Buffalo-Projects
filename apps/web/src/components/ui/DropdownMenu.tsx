"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { isValidElement } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Icon } from "./Icon";

import { cn } from "@/lib/utils";

/**
 * Preserve the menu's `asChild` and `onSelect` caller contracts while Base UI
 * owns focus, dismissal and positioning. Popup motion uses Base UI's
 * `data-[starting-style]` / `data-[ending-style]` attributes.
 */

function DropdownMenu(props: ComponentProps<typeof MenuPrimitive.Root>) {
  return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}

/**
 * Map a single `asChild` child onto Base UI's `render` prop (Base UI has no
 * Slot). Falls back to undefined when there is no valid single element.
 */
function asRender(
  children: ReactNode,
): ReactElement<{ children?: ReactNode }> | undefined {
  return isValidElement<{ children?: ReactNode }>(children)
    ? children
    : undefined;
}

type DropdownMenuTriggerProps = ComponentProps<typeof MenuPrimitive.Trigger> & {
  asChild?: boolean;
};

function DropdownMenuTrigger({
  asChild,
  children,
  render,
  ref,
  ...props
}: DropdownMenuTriggerProps) {
  const child = asRender(children);
  return (
    <MenuPrimitive.Trigger
      ref={ref}
      data-slot="dropdown-menu-trigger"
      render={render ?? (asChild ? child : undefined)}
      {...props}
    >
      {asChild ? child?.props.children : children}
    </MenuPrimitive.Trigger>
  );
}

const popupMotion =
  "origin-[var(--transform-origin)] transition-[opacity,transform,translate,scale] duration-[var(--duration-micro)] ease-[var(--ease-out)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:scale-[.985] data-[ending-style]:scale-[.985] data-[starting-style]:translate-y-0.5 data-[ending-style]:translate-y-0.5 data-[side=bottom]:data-[starting-style]:-translate-y-0.5 data-[side=bottom]:data-[ending-style]:-translate-y-0.5 data-[side=top]:data-[starting-style]:translate-y-0.5 data-[side=top]:data-[ending-style]:translate-y-0.5 data-[side=left]:data-[starting-style]:translate-x-0.5 data-[side=left]:data-[ending-style]:translate-x-0.5 data-[side=right]:data-[starting-style]:-translate-x-0.5 data-[side=right]:data-[ending-style]:-translate-x-0.5 data-[ending-style]:duration-[calc(var(--duration-micro)_-_30ms)] data-[ending-style]:ease-[var(--ease-exit)] data-[instant]:transition-none motion-reduce:transition-none";

type Align = "start" | "center" | "end";

type DropdownMenuContentProps = ComponentProps<typeof MenuPrimitive.Popup> & {
  sideOffset?: number;
  align?: Align;
};

function DropdownMenuContent({
  className,
  sideOffset = 8,
  align,
  ref,
  ...props
}: DropdownMenuContentProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        className="z-50 data-[instant]:transition-none"
      >
        <MenuPrimitive.Popup
          ref={ref}
          data-slot="dropdown-menu-content"
          className={cn(
            "min-w-45 overflow-hidden p-6 text-ink",
            popupMotion,
            className,
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

type DropdownMenuItemProps = Omit<
  ComponentProps<typeof MenuPrimitive.Item>,
  "onSelect"
> & {
  inset?: boolean;
  destructive?: boolean;
  /** Radix-compatible alias for Base UI's `onClick`. */
  onSelect?: (event: Event) => void;
};

function DropdownMenuItem({
  className,
  inset,
  destructive,
  onSelect,
  onClick,
  ref,
  ...props
}: DropdownMenuItemProps) {
  return (
    <MenuPrimitive.Item
      ref={ref}
      data-slot="dropdown-menu-item"
      onClick={(event) => {
        onClick?.(event);
        onSelect?.(event.nativeEvent);
      }}
      className={cn(
        "relative flex cursor-default select-none items-center gap-2 rounded-control px-6 py-6 text-control outline-hidden transition-colors",
        "data-[highlighted]:bg-well/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        inset && "pl-6",
        destructive
          ? "text-error-ink data-[highlighted]:bg-error/10 data-[highlighted]:text-error-ink"
          : "text-ink",
        className,
      )}
      {...props}
    />
  );
}

// Choices wear the menu item's slot, so the overlay foundation sizes them like
// every other item; `data-choice` says which kind they are.
const choiceItem = cn(
  "relative flex cursor-default select-none items-start text-ink outline-hidden transition-colors",
  "data-[highlighted]:bg-well/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
);

function ChoiceCheck() {
  return <Icon name="check" size={14} />;
}

/** One choice among several: the menu keeps the chosen value, Base UI the focus. */
function DropdownMenuRadioGroup(
  props: ComponentProps<typeof MenuPrimitive.RadioGroup>,
) {
  return (
    <MenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      {...props}
    />
  );
}

function DropdownMenuRadioItem({
  className,
  children,
  ref,
  ...props
}: ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return (
    <MenuPrimitive.RadioItem
      ref={ref}
      data-slot="dropdown-menu-item"
      data-choice="radio"
      className={cn(choiceItem, className)}
      {...props}
    >
      <MenuPrimitive.RadioItemIndicator
        keepMounted
        className="mt-1 shrink-0 text-action data-[unchecked]:invisible"
      >
        <ChoiceCheck />
      </MenuPrimitive.RadioItemIndicator>
      <span className="min-w-0 flex-1">{children}</span>
    </MenuPrimitive.RadioItem>
  );
}

/** A choice that is on or off, shown with a check like the radio items. */
function DropdownMenuCheckboxItem({
  className,
  children,
  ref,
  ...props
}: ComponentProps<typeof MenuPrimitive.CheckboxItem>) {
  return (
    <MenuPrimitive.CheckboxItem
      ref={ref}
      data-slot="dropdown-menu-item"
      data-choice="checkbox"
      className={cn(choiceItem, className)}
      {...props}
    >
      <MenuPrimitive.CheckboxItemIndicator
        keepMounted
        className="mt-1 shrink-0 text-action data-[unchecked]:invisible"
      >
        <ChoiceCheck />
      </MenuPrimitive.CheckboxItemIndicator>
      <span className="min-w-0 flex-1">{children}</span>
    </MenuPrimitive.CheckboxItem>
  );
}

function DropdownMenuGroup(props: ComponentProps<typeof MenuPrimitive.Group>) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}

function DropdownMenuGroupLabel({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.GroupLabel>) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-group-label"
      className={cn("max-w-72 px-3 pb-1 pt-2 text-meta text-ink-3", className)}
      {...props}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.Separator>) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("my-2 h-px bg-line", className)}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuGroupLabel,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};
