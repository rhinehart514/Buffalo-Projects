"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { MaterialLayer } from "./MaterialLayer";

import { cn } from "@/lib/utils";

export interface MaterialAction {
  id: string;
  label: string;
  icon?: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  primary?: boolean;
}

export function MobileActionDock({
  actions,
  className,
}: {
  actions: MaterialAction[];
  className?: string;
}) {
  const orderedActions = [...actions].sort((a, b) =>
    a.primary === b.primary ? 0 : a.primary ? -1 : 1,
  );

  return (
    <MaterialLayer
      tone="strong"
      className={cn(
        "fixed inset-x-3 bottom-20 z-40 flex gap-2 rounded-shell p-2 md:hidden",
        className,
      )}
    >
      {orderedActions.map((action) => {
        const actionClassName = cn(
          "inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-button px-3 py-2.5 text-[12px] font-medium transition-colors",
          action.primary
            ? "bg-foreground text-background hover:bg-foreground/90"
            : "bg-background text-foreground-secondary hover:bg-muted hover:text-foreground",
          action.disabled && "pointer-events-none opacity-50",
        );
        const content = (
          <>
            {action.icon ? (
              <span className="shrink-0">{action.icon}</span>
            ) : null}
            <span className="truncate">{action.label}</span>
          </>
        );

        return action.href ? (
          <Link key={action.id} href={action.href} className={actionClassName}>
            {content}
          </Link>
        ) : (
          <button
            key={action.id}
            type="button"
            className={actionClassName}
            onClick={action.onClick}
            disabled={action.disabled}
          >
            {content}
          </button>
        );
      })}
    </MaterialLayer>
  );
}
