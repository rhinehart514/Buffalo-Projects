/**
 * WorkspaceShell - credibility workflow shell for composer, rows, rails, and inspection.
 *
 * This is the layout primitive for Buffalo's proof workspace. It keeps users in
 * one task context while they capture work, inspect evidence, repair trust gaps,
 * and prepare a project to send.
 */

"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Drawer as VaulDrawer } from "vaul";

import { cn } from "@/lib/utils";

const shellVariants = cva(
  "grid min-h-[calc(100vh-2rem)] w-full overflow-hidden border border-glass-border bg-surface text-foreground shadow-2xl shadow-black/20",
  {
    variants: {
      density: {
        comfortable: "rounded-shell",
        compact: "rounded-card",
      },
      layout: {
        focus: "lg:grid-cols-[minmax(0,1fr)]",
        rail: "lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]",
        navRail: "lg:grid-cols-[220px_minmax(0,1fr)_minmax(280px,340px)]",
      },
    },
    defaultVariants: {
      density: "comfortable",
      layout: "rail",
    },
  },
);

export interface WorkspaceShellProps
  extends
    ComponentPropsWithoutRef<"section">,
    VariantProps<typeof shellVariants> {
  nav?: ReactNode;
  rail?: ReactNode;
}

export function WorkspaceShell({
  nav,
  rail,
  density,
  layout,
  className,
  children,
  ...props
}: WorkspaceShellProps) {
  const resolvedLayout = nav && rail ? "navRail" : rail ? "rail" : "focus";

  return (
    <section
      data-slot="workspace-shell"
      className={cn(
        shellVariants({ density, layout: layout ?? resolvedLayout }),
        className,
      )}
      {...props}
    >
      {nav && (
        <aside
          data-slot="workspace-nav"
          className="border-b border-glass-border bg-background/35 p-3 lg:border-b-0 lg:border-r"
        >
          {nav}
        </aside>
      )}
      <main
        data-slot="workspace-main"
        className="min-w-0 overflow-y-auto bg-background/20"
      >
        {children}
      </main>
      {rail && (
        <aside
          data-slot="workspace-context-rail"
          className="border-t border-glass-border bg-background/30 p-4 lg:border-l lg:border-t-0"
        >
          {rail}
        </aside>
      )}
    </section>
  );
}

export interface WorkspaceRegionProps extends ComponentPropsWithoutRef<"div"> {
  header?: ReactNode;
  composer?: ReactNode;
}

export function WorkspaceRegion({
  header,
  composer,
  className,
  children,
  ...props
}: WorkspaceRegionProps) {
  return (
    <div
      data-slot="workspace-region"
      className={cn(
        "mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-6",
        className,
      )}
      {...props}
    >
      {header && (
        <div data-slot="workspace-region-header" className="min-w-0">
          {header}
        </div>
      )}
      {composer && (
        <div data-slot="workspace-composer" className="min-w-0">
          {composer}
        </div>
      )}
      <div data-slot="workspace-region-content" className="min-w-0">
        {children}
      </div>
    </div>
  );
}

export interface InspectionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function InspectionDrawer({
  open,
  onOpenChange,
  title,
  description,
  actions,
  children,
}: InspectionDrawerProps) {
  return (
    <VaulDrawer.Root open={open} onOpenChange={onOpenChange} direction="right">
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-background/65" />
        <VaulDrawer.Content
          data-slot="inspection-drawer"
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-2xl border-t border-glass-border bg-surface-elevated shadow-2xl shadow-black/30 outline-none lg:inset-x-auto lg:bottom-0 lg:right-0 lg:top-0 lg:h-dvh lg:max-h-none lg:w-[420px] lg:rounded-none lg:border-l lg:border-t-0"
        >
          <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-glass-fill-elevated lg:hidden" />
          <div className="border-b border-glass-border px-5 pb-4 pt-5 lg:pt-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <VaulDrawer.Title className="text-base font-semibold tracking-normal text-foreground">
                  {title}
                </VaulDrawer.Title>
                {description && (
                  <VaulDrawer.Description className="mt-1 text-sm leading-5 text-foreground-secondary">
                    {description}
                  </VaulDrawer.Description>
                )}
              </div>
              {actions && <div className="shrink-0">{actions}</div>}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {children}
          </div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  );
}

export { shellVariants };
