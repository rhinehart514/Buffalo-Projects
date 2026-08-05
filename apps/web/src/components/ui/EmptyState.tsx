import Link from "next/link";
import { type ReactNode } from "react";

import { Button } from "./Button";

import { cn } from "@/lib/utils";

type EmptyStateVariant = "default" | "error";
type EmptyStateSize = "sm" | "md";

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
  /** `default` for no-data / onboarding, `error` for failures. */
  variant?: EmptyStateVariant;
  /** `sm` for nested panels, `md` for full sections. */
  size?: EmptyStateSize;
  className?: string;
}

const sizeStyles: Record<EmptyStateSize, { wrap: string; icon: string }> = {
  sm: { wrap: "p-6", icon: "size-9" },
  md: { wrap: "p-10", icon: "size-11" },
};

const variantStyles: Record<EmptyStateVariant, { wrap: string; icon: string }> =
  {
    default: {
      wrap: "border-dashed border-border bg-muted/40",
      icon: "border-border bg-background text-foreground-secondary",
    },
    error: {
      wrap: "border-solid border-destructive/30 bg-destructive/[0.05]",
      icon: "border-destructive/30 bg-background text-destructive",
    },
  };

export function EmptyState({
  title,
  description,
  action,
  icon,
  variant = "default",
  size = "md",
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
      className={cn(
        // Shares the async-state triad's entrance rhythm: a single easeOut
        // arrival (the authored `enter` intent, expressed in CSS so the
        // surface stays server-renderable). `animate-in` is neutralized to a
        // static block under prefers-reduced-motion globally.
        "flex animate-in flex-col items-center rounded-card border text-center",
        sizeStyles[size].wrap,
        variantStyles[variant].wrap,
        className,
      )}
    >
      {icon && (
        <div
          className={cn(
            "mb-4 flex items-center justify-center rounded-full border",
            sizeStyles[size].icon,
            variantStyles[variant].icon,
          )}
        >
          {icon}
        </div>
      )}
      <p className="text-[15px] font-semibold text-foreground">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-foreground-secondary">
          {description}
        </p>
      )}
      {action && (
        <div className="mt-5">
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
