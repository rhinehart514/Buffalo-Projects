import Link from "next/link";
import { type ElementType, type ReactNode } from "react";

import { Button } from "./Button";

import { cn } from "@/lib/utils";

type EmptyStateVariant = "default" | "error" | "permission";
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
  /** Semantic heading level for the surrounding document. */
  headingAs?: Extract<ElementType, "h2" | "h3" | "p">;
}

const sizeStyles: Record<EmptyStateSize, { wrap: string; icon: string }> = {
  sm: { wrap: "py-2", icon: "size-4" },
  md: { wrap: "py-6", icon: "size-5" },
};

const variantStyles: Record<EmptyStateVariant, { wrap: string; icon: string }> =
  {
    default: {
      wrap: "",
      icon: "text-foreground-secondary",
    },
    error: {
      wrap: "border-l-2 border-destructive/55 pl-4",
      icon: "text-destructive",
    },
    permission: {
      wrap: "border-l-2 border-warning/55 pl-4",
      icon: "text-warning",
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
  headingAs: Heading = "h3",
}: EmptyStateProps) {
  const isLinkAction =
    action &&
    typeof action === "object" &&
    "href" in action &&
    "label" in action;

  return (
    <div
      data-slot="empty-state"
      data-variant={variant}
      data-size={size}
      role={variant === "error" ? "alert" : undefined}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={cn(
        // Empty is a local condition, not an object. It sits in the page flow
        // without manufacturing a card around missing content.
        "flex max-w-xl flex-col items-start text-left",
        sizeStyles[size].wrap,
        variantStyles[variant].wrap,
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        {icon ? (
          <span
            aria-hidden
            className={cn(
              "flex shrink-0 items-center justify-center [&>svg]:size-full",
              sizeStyles[size].icon,
              variantStyles[variant].icon,
            )}
          >
            {icon}
          </span>
        ) : null}
        <Heading className="text-[15px] font-semibold text-foreground">
          {title}
        </Heading>
      </div>
      {description && (
        <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-foreground-secondary">
          {description}
        </p>
      )}
      {action && (
        <div className="mt-4">
          {isLinkAction ? (
            <Button asChild size="sm" variant="secondary">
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
