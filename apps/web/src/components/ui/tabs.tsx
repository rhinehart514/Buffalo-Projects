"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import * as React from "react";

import { cn } from "@/lib/utils";

function Tabs(props: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}

function TabsList({
  className,
  children,
  ref,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      ref={ref}
      data-slot="tabs-list"
      className={cn(
        "relative isolate inline-flex h-auto items-center justify-center gap-0 overflow-x-auto text-muted-foreground scrollbar-hide",
        className,
      )}
      {...props}
    >
      <TabsIndicator />
      {children}
    </TabsPrimitive.List>
  );
}

function TabsIndicator({
  className,
  ref,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Indicator>) {
  return (
    <TabsPrimitive.Indicator
      ref={ref}
      renderBeforeHydration
      aria-hidden="true"
      data-slot="tabs-indicator"
      className={cn(
        "pointer-events-none absolute left-0 top-1 z-0 h-auto w-(--active-tab-width) translate-x-(--active-tab-left) rounded-control bg-[var(--bp-signal-surface)] transition-[translate,width] duration-[var(--bp-motion-state)] ease-[var(--bp-ease-settle)] motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({
  className,
  ref,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Tab>) {
  return (
    <TabsPrimitive.Tab
      ref={ref}
      data-slot="tabs-trigger"
      className={cn(
        "relative z-[1] inline-flex shrink-0 items-center justify-center whitespace-normal text-sm font-medium transition-[color,opacity] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)]",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[active]:text-[var(--bp-signal-ink)]",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ref,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Panel>) {
  return (
    <TabsPrimitive.Panel
      ref={ref}
      data-slot="tabs-content"
      className={cn("mt-2", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
