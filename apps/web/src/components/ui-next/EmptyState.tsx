import Link from "next/link";
import { type ReactNode } from "react";

import { Button } from "./Button";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?:
    | {
        label: string;
        href: string;
      }
    | ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className = "",
}: EmptyStateProps) {
  const isLinkAction =
    action &&
    typeof action === "object" &&
    "href" in action &&
    "label" in action;

  return (
    <div
      data-slot="empty-state"
      className={`rounded-2xl border border-dashed border-glass-border bg-surface-elevated p-8 text-center ${className}`}
    >
      {icon && (
        <div className="mb-3 flex justify-center text-foreground-secondary">
          {icon}
        </div>
      )}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-foreground-secondary max-w-sm mx-auto">
          {description}
        </p>
      )}
      {action && (
        <div className="mt-4">
          {isLinkAction ? (
            <Button asChild size="sm">
              <Link href={(action as { href: string }).href}>
                {(action as { label: string }).label}
              </Link>
            </Button>
          ) : (
            action
          )}
        </div>
      )}
    </div>
  );
}
