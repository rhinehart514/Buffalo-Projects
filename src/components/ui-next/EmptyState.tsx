import Link from "next/link";
import { type ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    href: string;
  };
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
  return (
    <div
      className={`rounded-xl border border-dashed border-border bg-card p-8 text-center ${className}`}
    >
      {icon && (
        <div className="mb-3 flex justify-center text-muted-foreground/40">
          {icon}
        </div>
      )}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
      {action && (
        <Link
          href={action.href}
          className="mt-4 inline-flex items-center rounded-full bg-primary px-5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors no-underline"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
