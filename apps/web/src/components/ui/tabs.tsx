"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import * as React from "react";

import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, children, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "relative isolate inline-flex h-10 items-center justify-center gap-0.5 overflow-x-auto rounded-[var(--bp-radius-selection)] border border-border/80 bg-muted/45 p-1 text-muted-foreground shadow-[inset_0_1px_0_hsl(var(--background)/0.7)] scrollbar-hide",
      className,
    )}
    {...props}
  >
    <TabsIndicator />
    {children}
  </TabsPrimitive.List>
));
TabsList.displayName = "TabsList";

const TabsIndicator = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Indicator>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Indicator>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Indicator
    ref={ref}
    renderBeforeHydration
    aria-hidden="true"
    data-slot="tabs-indicator"
    className={cn(
      "pointer-events-none absolute left-0 top-1 z-0 h-[calc(100%-0.5rem)] w-(--active-tab-width) translate-x-(--active-tab-left) rounded-[var(--bp-radius-selection)] border border-[var(--bp-border-signal)] bg-[var(--bp-signal-surface)] shadow-[inset_0_1px_0_var(--bp-surface-highlight),0_1px_2px_color-mix(in_srgb,var(--bp-signal-active)_12%,transparent)] transition-[translate,width] duration-[var(--bp-motion-state)] ease-[var(--bp-ease-settle)] motion-reduce:transition-none",
      className,
    )}
    {...props}
  />
));
TabsIndicator.displayName = "TabsIndicator";

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Tab>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Tab>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Tab
    ref={ref}
    className={cn(
      "relative z-[1] inline-flex min-h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--bp-radius-selection)] px-3 py-1.5 text-sm font-medium ring-offset-background transition-[color,opacity] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)]",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      "data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[active]:text-[var(--bp-signal-ink)]",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = "TabsTrigger";

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Panel>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Panel>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Panel
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = "TabsContent";

export { Tabs, TabsList, TabsTrigger, TabsContent, TabsIndicator };
