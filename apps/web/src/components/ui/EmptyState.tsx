import Link from "next/link";
import { type ElementType, type ReactNode } from "react";

import { ButtonLink } from "./Button";

import { cn } from "@/lib/utils";

type EmptyStateVariant = "default" | "error" | "permission";
type EmptyStateSize = "sm" | "md";
interface EmptyStateLinkAction {
  label: string;
  href: string;
}

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: EmptyStateLinkAction | ReactNode;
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

function isEmptyStateLinkAction(
  action: EmptyStateProps["action"],
): action is EmptyStateLinkAction {
  return Boolean(
    action &&
    typeof action === "object" &&
    "href" in action &&
    "label" in action,
  );
}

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
      <div
        data-slot="empty-state-heading"
        className="flex items-center gap-2.5"
      >
        {icon ? (
          <span
            aria-hidden
            data-slot="empty-state-icon"
            className={cn(
              "flex shrink-0 items-center justify-center [&>svg]:size-full",
              sizeStyles[size].icon,
              variantStyles[variant].icon,
            )}
          >
            {icon}
          </span>
        ) : null}
        <Heading
          data-slot="empty-state-title"
          className="text-[15px] font-semibold text-foreground"
        >
          {title}
        </Heading>
      </div>
      {description && (
        <p
          data-slot="empty-state-description"
          className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-foreground-secondary"
        >
          {description}
        </p>
      )}
      {action && (
        <div data-slot="empty-state-action" className="mt-4">
          {isEmptyStateLinkAction(action) ? (
            <ButtonLink
              render={<Link href={action.href} />}
              size="sm"
              variant="secondary"
            >
              {action.label}
            </ButtonLink>
          ) : (
            action
          )}
        </div>
      )}
    </div>
  );
}
