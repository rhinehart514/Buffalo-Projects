import { ChevronRight } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import type { BadgeProps } from "./Badge";
import type { RowTone } from "./Row";
import { WorkspaceRow } from "./WorkspaceRow";

export interface EvidenceRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  sourceType: string;
  description?: string;
  state?: "verified" | "missing-source" | "private" | "weak";
  freshness?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

const EVIDENCE_STATE: Record<
  NonNullable<EvidenceRowProps["state"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  verified: { label: "Verified", status: "secondary", tone: "neutral" },
  "missing-source": {
    label: "Missing source",
    status: "secondary",
    tone: "neutral",
  },
  private: { label: "Private", status: "secondary", tone: "neutral" },
  weak: { label: "Weak evidence", status: "secondary", tone: "neutral" },
};

export function EvidenceRow({
  title,
  sourceType,
  description,
  state = "verified",
  freshness,
  icon,
  action,
  className,
  ...props
}: EvidenceRowProps) {
  const stateConfig = EVIDENCE_STATE[state];

  return (
    <WorkspaceRow
      title={title}
      description={description}
      eyebrow={sourceType}
      icon={icon}
      status={stateConfig.status}
      statusLabel={stateConfig.label}
      tone={stateConfig.tone}
      interactive
      meta={freshness}
      action={action ?? <ChevronRight aria-hidden className="mt-2 size-4" />}
      className={className}
      {...props}
    />
  );
}
