"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { isValidElement } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * DropdownMenu — the menu primitives currently used by the product, built on
 * Base UI's Menu primitive.
 *
 * Base UI's part names and render-prop model are adapted under the hood:
 *
 * - Radix `Root`        → `Menu.Root`
 * - Radix `Trigger`     → `Menu.Trigger`        (`asChild` → Base UI `render`)
 * - Radix `Content`     → `Menu.Portal` + `Menu.Positioner` + `Menu.Popup`
 *   (Radix's `align` / `sideOffset` move onto the Positioner)
 * - Radix `Item`        → `Menu.Item`           (`onSelect` → `onClick`)
 *
 * Styling selectors are rewired from Radix's `data-[state=open|closed]`
 * to Base UI's `data-[starting-style]` / `data-[ending-style]` so the dark,
 * hairline look and the calm enter/exit motion are preserved.
 */

function DropdownMenu(props: ComponentProps<typeof MenuPrimitive.Root>) {
  return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}

// Radix exposed a standalone Portal part; Base UI portals each surface
// internally (Content renders its own Portal). Kept as a transparent
// pass-through so consumers importing `DropdownMenuPortal` still compile.
function DropdownMenuPortal({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
DropdownMenuPortal.displayName = "DropdownMenuPortal";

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
  "origin-[var(--transform-origin)] transition-[opacity,transform,translate,scale] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:scale-[.985] data-[ending-style]:scale-[.985] data-[starting-style]:translate-y-0.5 data-[ending-style]:translate-y-0.5 data-[side=bottom]:data-[starting-style]:-translate-y-0.5 data-[side=bottom]:data-[ending-style]:-translate-y-0.5 data-[side=top]:data-[starting-style]:translate-y-0.5 data-[side=top]:data-[ending-style]:translate-y-0.5 data-[side=left]:data-[starting-style]:translate-x-0.5 data-[side=left]:data-[ending-style]:translate-x-0.5 data-[side=right]:data-[starting-style]:-translate-x-0.5 data-[side=right]:data-[ending-style]:-translate-x-0.5 data-[ending-style]:duration-[calc(var(--bp-motion-micro)_-_30ms)] data-[ending-style]:ease-[var(--bp-ease-exit)] data-[instant]:transition-none motion-reduce:transition-none";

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
            "min-w-[180px] overflow-hidden rounded-control border border-border bg-card/95 p-6 text-foreground shadow-lg",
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
        "relative flex cursor-default select-none items-center gap-2 rounded-control px-6 py-6 text-[13px] outline-hidden transition-colors",
        "data-[highlighted]:bg-muted/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        inset && "pl-6",
        destructive
          ? "text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive"
          : "text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuTrigger,
};
