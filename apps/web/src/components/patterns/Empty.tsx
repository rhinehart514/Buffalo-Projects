/**
 * Empty: what a place says when it has nothing to show. One pattern, three
 * reasons:
 *
 * - `nothing-yet`: nothing is here yet; lead with what to do next.
 * - `error`: loading failed. Announced (role=alert) and always offers a retry.
 * - `gated`: here, but not for this reader (beta, owner-only). No promises.
 *
 * Inline, it sits in the page flow without manufacturing a card around
 * missing content. With `page`, the error fills a route's error boundary.
 */
"use client";

import { m, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, type ElementType, type ReactNode } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { AlertTriangle, RotateCcw } from "@/icons";
import { enter } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

type EmptyVariant = "nothing-yet" | "error" | "gated";
type EmptySize = "sm" | "md";
interface EmptyLinkAction {
  label: string;
  href: string;
}

interface InlineEmptyProps {
  variant?: EmptyVariant;
  page?: false;
  title: string;
  description?: string;
  /** A link (rendered as a quiet button) or any control, such as a retry. */
  action?: EmptyLinkAction | ReactNode;
  icon?: ReactNode;
  /** `sm` for nested panels, `md` for full sections. */
  size?: EmptySize;
  className?: string;
  /** Semantic heading level for the surrounding document. */
  headingAs?: Extract<ElementType, "h2" | "h3" | "p">;
}

interface PageErrorProps {
  variant: "error";
  /** Fill the route: an error boundary's whole screen. */
  page: true;
  /** Logged once, and its digest shown as a reference. */
  error?: Error & { digest?: string };
  onRetry?: () => void;
  title?: string;
  description?: string;
}

export type EmptyProps = InlineEmptyProps | PageErrorProps;

const ICON_SIZE: Record<EmptySize, string> = { sm: "size-4", md: "size-5" };
const ICON_TONE: Record<EmptyVariant, string> = {
  "nothing-yet": "text-foreground-secondary",
  error: "text-destructive",
  gated: "text-warning",
};

function isLinkAction(
  action: InlineEmptyProps["action"],
): action is EmptyLinkAction {
  return Boolean(
    action &&
    typeof action === "object" &&
    "href" in action &&
    "label" in action,
  );
}

export function Empty(props: EmptyProps) {
  if (props.page) {
    return <PageError {...props} />;
  }
  const {
    title,
    description,
    action,
    icon,
    variant = "nothing-yet",
    size = "md",
    className = "",
    headingAs: Heading = "h3",
  } = props;
  return (
    <div
      data-slot="empty"
      data-variant={variant}
      data-size={size}
      role={variant === "error" ? "alert" : undefined}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={cn(
        "flex max-w-xl flex-col items-start py-6 text-left",
        className,
      )}
    >
      <div data-slot="empty-heading" className="flex items-center gap-2">
        {icon ? (
          <span
            aria-hidden
            data-slot="empty-icon"
            className={cn(
              "flex shrink-0 items-center justify-center [&>svg]:size-full",
              ICON_SIZE[size],
              ICON_TONE[variant],
            )}
          >
            {icon}
          </span>
        ) : null}
        <Heading
          data-slot="empty-title"
          className="text-[15px] font-semibold text-foreground"
        >
          {title}
        </Heading>
      </div>
      {description && (
        <p
          data-slot="empty-description"
          className="mt-2 max-w-[62ch] text-[13px] leading-relaxed text-foreground-secondary"
        >
          {description}
        </p>
      )}
      {action && (
        <div data-slot="empty-action" className="mt-4">
          {isLinkAction(action) ? (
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

function PageError({
  error,
  onRetry,
  title = "Something went wrong",
  description = "We couldn't load this. Try again in a moment.",
}: PageErrorProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (error) {
      logger.error("Route error boundary captured error", error);
    }
  }, [error]);

  return (
    <m.div
      data-slot="empty-page"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center"
      role="alert"
      variants={enter.resolve(prefersReduced ?? false)}
      initial="initial"
      animate="animate"
    >
      <div className="flex size-11 items-center justify-center rounded-control border border-destructive/30 bg-background text-destructive">
        <AlertTriangle className="size-5" aria-hidden />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="max-w-md text-[13px] leading-relaxed text-foreground-secondary">
          {description}
        </p>
        {error?.digest ? (
          <p className="mt-2 text-xs text-foreground-secondary/70">
            Error reference: {error.digest}
          </p>
        ) : null}
      </div>
      {onRetry ? (
        <Button
          variant="destructive"
          size="sm"
          onClick={() => {
            onRetry();
          }}
        >
          <RotateCcw aria-hidden />
          Try again
        </Button>
      ) : null}
    </m.div>
  );
}
