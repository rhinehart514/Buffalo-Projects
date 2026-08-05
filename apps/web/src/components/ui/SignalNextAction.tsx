import { ArrowRight } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import type { BadgeProps } from "./Badge";
import type { RowTone } from "./Row";
import { WorkspaceRow } from "./WorkspaceRow";

export interface SignalNextActionProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  description?: string;
  signal?:
    | "viewed"
    | "ignored"
    | "clicked"
    | "vouched"
    | "asked"
    | "stale"
    | "improved";
  actionLabel?: string;
  action?: ReactNode;
}

const SIGNAL_STATE: Record<
  NonNullable<SignalNextActionProps["signal"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  viewed: { label: "Viewed", status: "info", tone: "info" },
  ignored: { label: "No response", status: "warning", tone: "warning" },
  clicked: { label: "Clicked", status: "info", tone: "info" },
  asked: { label: "Question", status: "warning", tone: "warning" },
  vouched: { label: "Vouched", status: "success", tone: "success" },
  stale: { label: "Stale", status: "warning", tone: "warning" },
  improved: { label: "Improved", status: "success", tone: "success" },
};

export function SignalNextAction({
  title,
  description,
  signal = "viewed",
  actionLabel,
  action,
  className,
  ...props
}: SignalNextActionProps) {
  const signalConfig = SIGNAL_STATE[signal];

  return (
    <WorkspaceRow
      title={title}
      description={description}
      eyebrow="Signal"
      status={signalConfig.status}
      statusLabel={signalConfig.label}
      tone={signalConfig.tone}
      action={
        action ??
        (actionLabel ? (
          <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-foreground-secondary transition-colors group-hover/row:text-foreground">
            {actionLabel}
            <ArrowRight aria-hidden className="size-3.5" />
          </span>
        ) : undefined)
      }
      interactive={Boolean(action || actionLabel)}
      className={className}
      {...props}
    />
  );
}
