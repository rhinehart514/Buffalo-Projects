import Link from "next/link";
import { type ReactNode } from "react";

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
      className={`rounded-2xl border border-dashed border-glass-border bg-glass-fill/50 backdrop-blur-[32px] p-8 text-center ${className}`}
    >
      {icon && (
        <div className="mb-3 flex justify-center text-muted-foreground">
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
            <Link
              href={(action as { href: string }).href}
              className="inline-flex items-center rounded-full bg-primary px-5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors no-underline"
            >
              {(action as { label: string }).label}
            </Link>
          ) : (
            action
          )}
        </div>
      )}
    </div>
  );
}
