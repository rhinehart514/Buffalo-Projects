"use client";

// Sidebar anatomy retains its existing data-sidebar hooks; refs are ordinary React 19 props.
import type { ComponentPropsWithRef } from "react";

import { cn } from "@/lib/utils";

export function SidebarHeader({
  className,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-sidebar="header"
      data-slot="sidebar-header"
      className={cn("flex shrink-0 flex-col", className)}
      {...props}
    />
  );
}

export function SidebarContent({
  className,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-sidebar="content"
      data-slot="sidebar-content"
      className={cn("flex flex-1 flex-col", className)}
      {...props}
    />
  );
}

export function SidebarFooter({
  className,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-sidebar="footer"
      data-slot="sidebar-footer"
      className={cn("flex shrink-0 flex-col", className)}
      {...props}
    />
  );
}

export function SidebarGroup({
  className,
  ...props
}: ComponentPropsWithRef<"div">) {
  return (
    <div
      data-sidebar="group"
      data-slot="sidebar-group"
      className={cn("relative flex w-full min-w-0 flex-col", className)}
      {...props}
    />
  );
}
