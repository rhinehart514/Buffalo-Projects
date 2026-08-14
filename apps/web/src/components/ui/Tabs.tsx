"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export const Tabs = TabsPrimitive.Root;

export const TabsList = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "relative flex min-h-10 items-end gap-1 overflow-x-auto border-b border-border",
      className,
    )}
    {...props}
  />
));
TabsList.displayName = "TabsList";

export const TabsTrigger = forwardRef<
  HTMLElement,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Tab>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Tab
    ref={ref}
    className={cn(
      "focus-blue relative z-10 inline-flex min-h-10 shrink-0 items-center justify-center gap-2 px-3",
      "text-sm font-medium text-foreground-secondary transition-[color,opacity] duration-150",
      "hover:text-foreground data-[active]:text-foreground",
      "data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
      "pointer-coarse:min-h-11",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = "TabsTrigger";

export const TabsIndicator = forwardRef<
  HTMLSpanElement,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Indicator>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Indicator
    ref={ref}
    className={cn(
      "absolute bottom-[-1px] left-[var(--active-tab-left)] z-20 h-0.5 w-[var(--active-tab-width)] bg-success",
      "transition-[left,width] duration-200 ease-out motion-reduce:transition-none",
      className,
    )}
    {...props}
  />
));
TabsIndicator.displayName = "TabsIndicator";

export const TabsContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Panel>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Panel
    ref={ref}
    className={cn("focus-blue min-w-0 py-4", className)}
    {...props}
  />
));
TabsContent.displayName = "TabsContent";
