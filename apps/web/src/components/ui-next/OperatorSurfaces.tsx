/**
 * Operator and admin surfaces.
 *
 * Dense, queue-first primitives for trust-gap review and privileged support
 * actions. These are intentionally utilitarian: the job is safe inspection,
 * clear risk, and auditable action.
 */

"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileSearch,
  ShieldCheck,
} from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Button } from "./Button";
import { InspectionDrawer } from "./WorkspaceShell";

import { cn } from "@/lib/utils";

export interface OperatorQueueItem {
  id: string;
  builder: string;
  project: string;
  trustGap: string;
  readiness: "ready" | "needs-review" | "blocked" | "private";
  risk: "low" | "medium" | "high";
  lastActivity: string;
  score?: number;
}

const READINESS_STATE: Record<
  OperatorQueueItem["readiness"],
  { label: string; variant: BadgeProps["variant"] }
> = {
  ready: { label: "Ready", variant: "success" },
  "needs-review": { label: "Needs review", variant: "warning" },
  blocked: { label: "Blocked", variant: "destructive" },
  private: { label: "Private", variant: "secondary" },
};

const RISK_STATE: Record<
  OperatorQueueItem["risk"],
  { label: string; variant: BadgeProps["variant"] }
> = {
  low: { label: "Low risk", variant: "success" },
  medium: { label: "Medium risk", variant: "warning" },
  high: { label: "High risk", variant: "destructive" },
};

export interface OperatorQueueTableProps extends ComponentPropsWithoutRef<"div"> {
  items: OperatorQueueItem[];
  activeId?: string;
  onInspect?: (item: OperatorQueueItem) => void;
}

export function OperatorQueueTable({
  items,
  activeId,
  onInspect,
  className,
  ...props
}: OperatorQueueTableProps) {
  return (
    <div
      data-slot="operator-queue-table"
      className={cn(
        "overflow-hidden rounded-card border border-glass-border bg-background text-foreground",
        className,
      )}
      {...props}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-border bg-surface-elevated px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            Operator queue
          </p>
          <p className="text-xs text-foreground-secondary">
            Review by trust gap, readiness, last activity, and risk.
          </p>
        </div>
        <Badge variant="warning" appearance="light">
          {items.length} review items
        </Badge>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-xs text-foreground-secondary">
              <th className="px-4 py-2 font-medium">Builder</th>
              <th className="px-4 py-2 font-medium">Project</th>
              <th className="px-4 py-2 font-medium">Trust gap</th>
              <th className="px-4 py-2 font-medium">Readiness</th>
              <th className="px-4 py-2 font-medium">Risk</th>
              <th className="px-4 py-2 font-medium">Last activity</th>
              <th className="px-4 py-2 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const readiness = READINESS_STATE[item.readiness];
              const risk = RISK_STATE[item.risk];

              return (
                <tr
                  key={item.id}
                  data-active={item.id === activeId || undefined}
                  className="text-sm data-[active=true]:bg-primary-subtle"
                >
                  <td className="border-t border-glass-border px-4 py-3 font-medium text-foreground">
                    {item.builder}
                  </td>
                  <td className="border-t border-glass-border px-4 py-3 text-foreground-secondary">
                    {item.project}
                  </td>
                  <td className="border-t border-glass-border px-4 py-3 text-foreground-secondary">
                    {item.trustGap}
                  </td>
                  <td className="border-t border-glass-border px-4 py-3">
                    <Badge variant={readiness.variant} appearance="light">
                      {readiness.label}
                    </Badge>
                  </td>
                  <td className="border-t border-glass-border px-4 py-3">
                    <Badge variant={risk.variant} appearance="light">
                      {risk.label}
                    </Badge>
                  </td>
                  <td className="border-t border-glass-border px-4 py-3 text-foreground-secondary">
                    {item.lastActivity}
                  </td>
                  <td className="border-t border-glass-border px-4 py-3 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      leftIcon={<Eye aria-hidden />}
                      onClick={() => onInspect?.(item)}
                    >
                      Inspect
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export interface EvidenceReviewDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  source: string;
  provenance: string;
  visibility: "public" | "link-only" | "private" | "owner-only";
  contribution: string;
  risk?: string;
  actions?: ReactNode;
}

export function EvidenceReviewDrawer({
  open,
  onOpenChange,
  title,
  source,
  provenance,
  visibility,
  contribution,
  risk,
  actions,
}: EvidenceReviewDrawerProps) {
  return (
    <InspectionDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="Inspect source, proof contribution, visibility, and review risk without leaving the queue."
      actions={
        <Badge variant={risk ? "warning" : "success"} appearance="light">
          {risk ? "Review risk" : "Ready"}
        </Badge>
      }
    >
      <div data-slot="evidence-review-drawer" className="space-y-4">
        <ReviewField icon={<FileSearch aria-hidden />} label="Source">
          {source}
        </ReviewField>
        <ReviewField icon={<ShieldCheck aria-hidden />} label="Provenance">
          {provenance}
        </ReviewField>
        <ReviewField icon={<Eye aria-hidden />} label="Visibility">
          {visibility}
        </ReviewField>
        <ReviewField icon={<CheckCircle2 aria-hidden />} label="Contribution">
          {contribution}
        </ReviewField>
        {risk && (
          <ReviewField icon={<AlertTriangle aria-hidden />} label="Risk">
            {risk}
          </ReviewField>
        )}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </InspectionDrawer>
  );
}

function ReviewField({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-panel border border-glass-border bg-background p-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
        <span className="[&_svg]:size-4">{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-sm leading-6 text-foreground">{children}</p>
    </div>
  );
}

export interface SupportActionRowProps extends ComponentPropsWithoutRef<"button"> {
  title: string;
  description: string;
  auditContext: string;
  risk?: "low" | "medium" | "high";
  icon?: ReactNode;
}

export function SupportActionRow({
  title,
  description,
  auditContext,
  risk = "low",
  icon,
  className,
  ...props
}: SupportActionRowProps) {
  const riskState = RISK_STATE[risk];

  return (
    <button
      type="button"
      data-slot="support-action-row"
      className={cn(
        "flex w-full min-w-0 items-start gap-3 rounded-panel border border-glass-border bg-background p-3 text-left transition-colors hover:border-glass-border-hover hover:bg-glass-fill",
        className,
      )}
      {...props}
    >
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control border border-glass-border bg-surface-elevated text-foreground-secondary [&_svg]:size-4">
        {icon ?? <Clock aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-foreground">{title}</span>
          <Badge variant={riskState.variant} appearance="light" size="sm">
            {riskState.label}
          </Badge>
        </span>
        <span className="mt-1 block text-xs leading-5 text-foreground-secondary">
          {description}
        </span>
        <span className="mt-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
          Audit: {auditContext}
        </span>
      </span>
    </button>
  );
}
