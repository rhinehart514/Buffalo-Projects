import { ChevronRight } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import type { BadgeProps } from "./Badge";
import type { RowTone } from "./Row";
import { WorkspaceRow } from "./WorkspaceRow";

export interface ProjectRowProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: string;
  claim?: string;
  readiness?: "ready" | "needs-evidence" | "private-risk" | "draft";
  evidenceCount?: number;
  updatedAt?: string;
  action?: ReactNode;
  selected?: boolean;
}

const PROJECT_READINESS: Record<
  NonNullable<ProjectRowProps["readiness"]>,
  { label: string; status: BadgeProps["variant"]; tone: RowTone }
> = {
  ready: { label: "Ready", status: "success", tone: "success" },
  "needs-evidence": {
    label: "Missing evidence",
    status: "warning",
    tone: "warning",
  },
  "private-risk": {
    label: "Private risk",
    status: "secondary",
    tone: "neutral",
  },
  draft: { label: "Draft", status: "outline", tone: "neutral" },
};

export function ProjectRow({
  title,
  claim,
  readiness = "draft",
  evidenceCount,
  updatedAt,
  action,
  selected,
  className,
  ...props
}: ProjectRowProps) {
  const readinessConfig = PROJECT_READINESS[readiness];

  return (
    <WorkspaceRow
      title={title}
      description={claim}
      eyebrow="Project"
      status={readinessConfig.status}
      statusLabel={readinessConfig.label}
      tone={readinessConfig.tone}
      selected={selected}
      interactive
      meta={
        <div>
          {typeof evidenceCount === "number" ? (
            <p className="font-medium text-foreground">
              {evidenceCount} sources
            </p>
          ) : null}
          {updatedAt ? <p className="mt-0.5">{updatedAt}</p> : null}
        </div>
      }
      action={action ?? <ChevronRight aria-hidden className="mt-2 size-4" />}
      className={className}
      {...props}
    />
  );
}
