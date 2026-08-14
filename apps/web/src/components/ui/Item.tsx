import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export const Item = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="item"
      className={cn(
        "group/item flex min-w-0 items-start gap-3 border-b border-border py-4 last:border-b-0",
        className,
      )}
      {...props}
    />
  ),
);
Item.displayName = "Item";

export const ItemContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="item-content"
    className={cn("min-w-0 flex-1", className)}
    {...props}
  />
));
ItemContent.displayName = "ItemContent";

export const ItemTitle = forwardRef<
  HTMLHeadingElement,
  ComponentPropsWithoutRef<"h3">
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    data-slot="item-title"
    className={cn("text-sm font-semibold leading-5 text-foreground", className)}
    {...props}
  />
));
ItemTitle.displayName = "ItemTitle";

export const ItemDescription = forwardRef<
  HTMLParagraphElement,
  ComponentPropsWithoutRef<"p">
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    data-slot="item-description"
    className={cn(
      "mt-1 text-sm leading-5 text-foreground-secondary",
      className,
    )}
    {...props}
  />
));
ItemDescription.displayName = "ItemDescription";

export const ItemActions = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="item-actions"
    className={cn("ml-auto flex shrink-0 items-center gap-2", className)}
    {...props}
  />
));
ItemActions.displayName = "ItemActions";
