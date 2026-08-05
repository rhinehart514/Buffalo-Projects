"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Check, ChevronRight } from "lucide-react";
import { forwardRef, isValidElement } from "react";
import type {
  ComponentPropsWithoutRef,
  ElementRef,
  ReactElement,
  ReactNode,
} from "react";

import { cn } from "@/lib/utils";

/**
 * DropdownMenu — menus with selection state (checkbox / radio / sub),
 * built on Base UI's Menu primitive.
 *
 * The public surface mirrors the previous Radix-based wrapper exactly so
 * every consumer compiles and behaves unchanged. Base UI's part names and
 * render-prop model are adapted under the hood:
 *
 * - Radix `Root`        → `Menu.Root`
 * - Radix `Trigger`     → `Menu.Trigger`        (`asChild` → Base UI `render`)
 * - Radix `Content`     → `Menu.Portal` + `Menu.Positioner` + `Menu.Popup`
 *   (Radix's `align` / `sideOffset` move onto the Positioner)
 * - Radix `Item`        → `Menu.Item`           (`onSelect` → `onClick`)
 * - Radix `CheckboxItem`→ `Menu.CheckboxItem` + `Menu.CheckboxItemIndicator`
 * - Radix `Sub`         → `Menu.SubmenuRoot`
 * - Radix `SubTrigger`  → `Menu.SubmenuTrigger`
 * - Radix `SubContent`  → `Menu.Portal` + `Menu.Positioner` + `Menu.Popup`
 * - Radix `Separator`   → `Menu.Separator`
 * - Radix `Group`       → `Menu.Group`
 * - Radix `RadioGroup`  → `Menu.RadioGroup`
 *
 * Styling selectors are rewired from Radix's `data-[state=open|closed]`
 * to Base UI's `data-[starting-style]` / `data-[ending-style]` so the dark,
 * hairline look and the calm enter/exit motion are preserved.
 */

const DropdownMenu = MenuPrimitive.Root;
const DropdownMenuGroup = MenuPrimitive.Group;
const DropdownMenuRadioGroup = MenuPrimitive.RadioGroup;
const DropdownMenuSub = MenuPrimitive.SubmenuRoot;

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
function asRender(children: ReactNode): ReactElement | undefined {
  return isValidElement(children) ? children : undefined;
}

type DropdownMenuTriggerProps = ComponentPropsWithoutRef<
  typeof MenuPrimitive.Trigger
> & {
  asChild?: boolean;
};

const DropdownMenuTrigger = forwardRef<
  HTMLButtonElement,
  DropdownMenuTriggerProps
>(({ asChild, children, render, ...props }, ref) => (
  <MenuPrimitive.Trigger
    ref={ref}
    render={render ?? (asChild ? asRender(children) : undefined)}
    {...props}
  >
    {asChild ? undefined : children}
  </MenuPrimitive.Trigger>
));
DropdownMenuTrigger.displayName = "DropdownMenuTrigger";

type DropdownMenuSubTriggerProps = ComponentPropsWithoutRef<
  typeof MenuPrimitive.SubmenuTrigger
> & {
  inset?: boolean;
};

const DropdownMenuSubTrigger = forwardRef<
  ElementRef<typeof MenuPrimitive.SubmenuTrigger>,
  DropdownMenuSubTriggerProps
>(({ className, inset, children, ...props }, ref) => (
  <MenuPrimitive.SubmenuTrigger
    ref={ref}
    className={cn(
      "flex cursor-default select-none items-center gap-2 rounded-input px-3 py-2 text-[13px] outline-hidden transition-colors data-[highlighted]:bg-muted/45 data-[popup-open]:bg-muted/45",
      inset && "pl-8",
      className,
    )}
    {...props}
  >
    {children}
    <ChevronRight aria-hidden className="ml-auto size-4" />
  </MenuPrimitive.SubmenuTrigger>
));
DropdownMenuSubTrigger.displayName = "DropdownMenuSubTrigger";

const popupMotion =
  "data-[starting-style]:animate-in data-[ending-style]:animate-out data-[ending-style]:fade-out-0 data-[starting-style]:fade-in-0 data-[ending-style]:zoom-out-95 data-[starting-style]:zoom-in-95";

const DropdownMenuSubContent = forwardRef<
  ElementRef<typeof MenuPrimitive.Popup>,
  ComponentPropsWithoutRef<typeof MenuPrimitive.Popup> & {
    sideOffset?: number;
  }
>(({ className, sideOffset = 8, ...props }, ref) => (
  <MenuPrimitive.Portal>
    <MenuPrimitive.Positioner sideOffset={sideOffset} className="z-50">
      <MenuPrimitive.Popup
        ref={ref}
        className={cn(
          "min-w-[10rem] overflow-hidden rounded-dialog border border-border bg-card p-2 text-foreground shadow-sm",
          popupMotion,
          className,
        )}
        {...props}
      />
    </MenuPrimitive.Positioner>
  </MenuPrimitive.Portal>
));
DropdownMenuSubContent.displayName = "DropdownMenuSubContent";

type Align = "start" | "center" | "end";

const DropdownMenuContent = forwardRef<
  ElementRef<typeof MenuPrimitive.Popup>,
  ComponentPropsWithoutRef<typeof MenuPrimitive.Popup> & {
    sideOffset?: number;
    align?: Align;
  }
>(({ className, sideOffset = 8, align, ...props }, ref) => (
  <MenuPrimitive.Portal>
    <MenuPrimitive.Positioner
      sideOffset={sideOffset}
      align={align}
      className="z-50"
    >
      <MenuPrimitive.Popup
        ref={ref}
        className={cn(
          "min-w-[180px] overflow-hidden rounded-dialog border border-border bg-card p-2 text-foreground shadow-sm",
          popupMotion,
          className,
        )}
        {...props}
      />
    </MenuPrimitive.Positioner>
  </MenuPrimitive.Portal>
));
DropdownMenuContent.displayName = "DropdownMenuContent";

type DropdownMenuItemProps = Omit<
  ComponentPropsWithoutRef<typeof MenuPrimitive.Item>,
  "onSelect"
> & {
  inset?: boolean;
  destructive?: boolean;
  /** Radix-compatible alias for Base UI's `onClick`. */
  onSelect?: (event: Event) => void;
};

const DropdownMenuItem = forwardRef<
  ElementRef<typeof MenuPrimitive.Item>,
  DropdownMenuItemProps
>(({ className, inset, destructive, onSelect, onClick, ...props }, ref) => (
  <MenuPrimitive.Item
    ref={ref}
    onClick={(event) => {
      onClick?.(event);
      onSelect?.(event.nativeEvent);
    }}
    className={cn(
      "relative flex cursor-default select-none items-center gap-2 rounded-control px-3 py-2 text-[13px] outline-hidden transition-colors",
      "data-[highlighted]:bg-muted/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      inset && "pl-8",
      destructive
        ? "text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive"
        : "text-foreground",
      className,
    )}
    {...props}
  />
));
DropdownMenuItem.displayName = "DropdownMenuItem";

const DropdownMenuCheckboxItem = forwardRef<
  ElementRef<typeof MenuPrimitive.CheckboxItem>,
  ComponentPropsWithoutRef<typeof MenuPrimitive.CheckboxItem>
>(({ className, children, checked, ...props }, ref) => (
  <MenuPrimitive.CheckboxItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-input py-2 pl-8 pr-3 text-[13px] outline-hidden transition-colors data-[highlighted]:bg-muted/45 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className,
    )}
    checked={checked}
    {...props}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <MenuPrimitive.CheckboxItemIndicator>
        <Check aria-hidden className="size-4" />
      </MenuPrimitive.CheckboxItemIndicator>
    </span>
    {children}
  </MenuPrimitive.CheckboxItem>
));
DropdownMenuCheckboxItem.displayName = "DropdownMenuCheckboxItem";

const DropdownMenuSeparator = forwardRef<
  ElementRef<typeof MenuPrimitive.Separator>,
  ComponentPropsWithoutRef<typeof MenuPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <MenuPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
));
DropdownMenuSeparator.displayName = "DropdownMenuSeparator";

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
};
