import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Row, type RowTone } from "./Row";

export interface WorkspaceRowProps extends ComponentPropsWithoutRef<"div"> {
  title: string;
  description?: string;
  eyebrow?: string;
  icon?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  status?: BadgeProps["variant"];
  statusLabel?: string;
  tone?: RowTone;
  selected?: boolean;
  interactive?: boolean;
}

/** Shared dense arrangement for status-bearing workspace rows. */
export function WorkspaceRow({
  title,
  description,
  eyebrow,
  icon,
  meta,
  action,
  status,
  statusLabel,
  tone = "neutral",
  selected,
  interactive,
  className,
  children,
  ...props
}: WorkspaceRowProps) {
  return (
    <Row
      register="dense"
      tone={tone}
      selected={selected}
      interactive={interactive}
      eyebrow={eyebrow}
      description={description}
      meta={meta}
      trailing={action}
      leading={
        icon ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-transparent text-foreground-secondary [&_svg]:size-4">
            {icon}
          </span>
        ) : undefined
      }
      chips={
        status && statusLabel ? (
          <Badge variant={status} appearance="light" size="sm">
            {statusLabel}
          </Badge>
        ) : undefined
      }
      title={
        <p className="truncate text-sm font-medium text-foreground">{title}</p>
      }
      className={className}
      {...props}
    >
      {children}
    </Row>
  );
}
