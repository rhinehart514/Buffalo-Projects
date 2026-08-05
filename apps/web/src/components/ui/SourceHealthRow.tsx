import { ChevronRight } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import type { BadgeProps } from "./Badge";
import type { RowTone } from "./Row";
import { WorkspaceRow } from "./WorkspaceRow";

export interface SourceHealthRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  description?: string;
  state?:
    | "contributing"
    | "connected"
    | "stale"
    | "permission-issue"
    | "rate-limited"
    | "no-usable-evidence"
    | "disconnected";
  contribution?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

const SOURCE_HEALTH_STATE: Record<
  NonNullable<SourceHealthRowProps["state"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  contributing: {
    label: "Contributes proof",
    status: "success",
    tone: "success",
  },
  connected: { label: "Connected", status: "info", tone: "info" },
  stale: { label: "Stale", status: "warning", tone: "warning" },
  "permission-issue": {
    label: "Permission issue",
    status: "destructive",
    tone: "destructive",
  },
  "rate-limited": {
    label: "Rate-limited",
    status: "warning",
    tone: "warning",
  },
  "no-usable-evidence": {
    label: "No usable evidence",
    status: "warning",
    tone: "warning",
  },
  disconnected: { label: "Disconnected", status: "secondary", tone: "neutral" },
};

export function SourceHealthRow({
  title,
  description,
  state = "connected",
  contribution,
  icon,
  action,
  className,
  ...props
}: SourceHealthRowProps) {
  const stateConfig = SOURCE_HEALTH_STATE[state];

  return (
    <WorkspaceRow
      title={title}
      description={description}
      eyebrow="Source"
      icon={icon}
      status={stateConfig.status}
      statusLabel={stateConfig.label}
      tone={stateConfig.tone}
      meta={contribution}
      action={action ?? <ChevronRight aria-hidden className="mt-2 size-4" />}
      interactive
      className={className}
      {...props}
    />
  );
}
