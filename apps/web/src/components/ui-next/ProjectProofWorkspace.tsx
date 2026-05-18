/**
 * Project proof workspace primitives.
 *
 * These primitives shape the project-detail surface: claim header, proof
 * timeline, and evidence rail. They keep proof hierarchy stable across app
 * routes and public reviewer pages.
 */

import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Eye,
  FileQuestion,
  GitBranch,
  Lock,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Button } from "./Button";
import { CoreObjectFrame } from "./CoreObjectFrame";
import { EvidenceRow, MilestoneRow } from "./Row";
import { Surface } from "./Surface";

import { cn } from "@/lib/utils";

export type ProjectReadinessState = "ready" | "needs-proof" | "private-risk";
export type ProjectVisibilityState = "public" | "link-only" | "private";

const READINESS_BADGE: Record<
  ProjectReadinessState,
  { label: string; variant: BadgeProps["variant"] }
> = {
  ready: { label: "Ready to send", variant: "success" },
  "needs-proof": { label: "Needs proof", variant: "warning" },
  "private-risk": { label: "Privacy risk", variant: "secondary" },
};

const VISIBILITY_BADGE: Record<
  ProjectVisibilityState,
  { label: string; variant: BadgeProps["variant"]; icon: ReactNode }
> = {
  public: {
    label: "Public",
    variant: "success",
    icon: <Eye aria-hidden />,
  },
  "link-only": {
    label: "Link-only",
    variant: "info",
    icon: <Send aria-hidden />,
  },
  private: {
    label: "Private",
    variant: "secondary",
    icon: <Lock aria-hidden />,
  },
};

export interface ProjectClaimHeaderProps extends ComponentPropsWithoutRef<"section"> {
  title: string;
  claim: string;
  owner?: ReactNode;
  visibility: ProjectVisibilityState;
  readiness: ProjectReadinessState;
  evidenceCount?: number;
  strongestArtifact?: ReactNode;
  updatedAt?: ReactNode;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
}

export function ProjectClaimHeader({
  title,
  claim,
  owner,
  visibility,
  readiness,
  evidenceCount,
  strongestArtifact,
  updatedAt,
  primaryAction,
  secondaryAction,
  className,
  ...props
}: ProjectClaimHeaderProps) {
  const readinessBadge = READINESS_BADGE[readiness];
  const visibilityBadge = VISIBILITY_BADGE[visibility];

  return (
    <Surface
      as="section"
      data-slot="project-claim-header"
      variant="raised"
      radius="xl"
      padding="lg"
      className={className}
      {...props}
    >
      <CoreObjectFrame
        eyebrow="Project claim"
        icon={<GitBranch aria-hidden />}
        title={title}
        description={claim}
        owner={owner}
        timestamp={updatedAt}
        visibility={
          <span className="inline-flex items-center gap-1">
            <span className="[&_svg]:size-3">{visibilityBadge.icon}</span>
            {visibilityBadge.label}
          </span>
        }
        evidenceCount={evidenceCount}
        strongestArtifact={strongestArtifact}
        readinessState={readinessBadge.variant}
        readinessLabel={readinessBadge.label}
        reviewState={visibilityBadge.variant}
        reviewLabel={visibilityBadge.label}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
      />
    </Surface>
  );
}

export interface ProofTimelineMilestone {
  id: string;
  title: string;
  description?: string;
  date?: string;
}

export interface ProofTimelineEvidence {
  id: string;
  title: string;
  sourceType: string;
  description?: string;
  state?: "verified" | "missing-source" | "private" | "weak";
  freshness?: string;
  icon?: ReactNode;
  onClick?: () => void;
}

export interface ProofTimelineQuestion {
  id: string;
  question: string;
  answer?: string;
  state?: "answered" | "open";
}

export interface ProofTimelineProps extends ComponentPropsWithoutRef<"section"> {
  strongestArtifact?: ReactNode;
  milestones?: ProofTimelineMilestone[];
  evidence?: ProofTimelineEvidence[];
  questions?: ProofTimelineQuestion[];
}

export function ProofTimeline({
  strongestArtifact,
  milestones = [],
  evidence = [],
  questions = [],
  className,
  ...props
}: ProofTimelineProps) {
  return (
    <Surface
      as="section"
      data-slot="proof-timeline"
      variant="solid"
      radius="xl"
      padding="none"
      className={cn("overflow-hidden", className)}
      {...props}
    >
      <div className="border-b border-glass-border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Proof timeline
            </p>
            <p className="mt-1 text-xs leading-5 text-foreground-secondary">
              Strongest artifact, milestones, evidence, and reviewer questions
              in one inspectable path.
            </p>
          </div>
          <Badge variant="info" appearance="light">
            Reviewer order
          </Badge>
        </div>
        {strongestArtifact && (
          <div className="mt-4 rounded-panel border border-primary/15 bg-primary/10 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
              Strongest artifact
            </p>
            <div className="mt-1 text-sm leading-6 text-foreground">
              {strongestArtifact}
            </div>
          </div>
        )}
      </div>

      {milestones.length > 0 && (
        <TimelineSection title="Milestones">
          {milestones.map((milestone, index) => (
            <MilestoneRow
              key={milestone.id}
              animated={false}
              week={index + 1}
              shipped={milestone.title}
              learned={milestone.description}
              date={milestone.date}
            />
          ))}
        </TimelineSection>
      )}

      {evidence.length > 0 && (
        <TimelineSection title="Evidence">
          {evidence.map((item) => (
            <EvidenceRow
              key={item.id}
              icon={item.icon}
              sourceType={item.sourceType}
              title={item.title}
              description={item.description}
              state={item.state}
              freshness={item.freshness}
              onClick={item.onClick}
            />
          ))}
        </TimelineSection>
      )}

      {questions.length > 0 && (
        <TimelineSection title="Reviewer questions">
          {questions.map((question) => (
            <div
              key={question.id}
              className="flex items-start gap-3 border-b border-divider px-3 py-3.5 last:border-b-0"
            >
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-control border border-glass-border bg-surface-elevated text-foreground-secondary">
                <FileQuestion aria-hidden className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">
                    {question.question}
                  </p>
                  <Badge
                    variant={
                      question.state === "answered" ? "success" : "warning"
                    }
                    appearance="light"
                    size="sm"
                  >
                    {question.state === "answered" ? "Answered" : "Open"}
                  </Badge>
                </div>
                {question.answer && (
                  <p className="mt-1 text-xs leading-5 text-foreground-secondary">
                    {question.answer}
                  </p>
                )}
              </div>
            </div>
          ))}
        </TimelineSection>
      )}
    </Surface>
  );
}

function TimelineSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-glass-border last:border-b-0">
      <div className="border-b border-glass-border bg-surface-elevated px-4 py-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}

export interface EvidenceRailProps extends ComponentPropsWithoutRef<"aside"> {
  evidenceCount: number;
  verifiedCount: number;
  privateCount?: number;
  missingCount?: number;
  weakCount?: number;
  freshness?: string;
  sourceHealth?: "fresh" | "stale" | "missing" | "private";
  nextAction?: ReactNode;
}

export function EvidenceRail({
  evidenceCount,
  verifiedCount,
  privateCount = 0,
  missingCount = 0,
  weakCount = 0,
  freshness,
  sourceHealth = "fresh",
  nextAction,
  className,
  ...props
}: EvidenceRailProps) {
  const healthConfig = {
    fresh: {
      label: "Fresh",
      variant: "success" as BadgeProps["variant"],
      icon: <CheckCircle2 aria-hidden />,
    },
    stale: {
      label: "Stale",
      variant: "warning" as BadgeProps["variant"],
      icon: <Calendar aria-hidden />,
    },
    missing: {
      label: "Missing source",
      variant: "warning" as BadgeProps["variant"],
      icon: <AlertTriangle aria-hidden />,
    },
    private: {
      label: "Private",
      variant: "secondary" as BadgeProps["variant"],
      icon: <Lock aria-hidden />,
    },
  }[sourceHealth];

  return (
    <aside
      data-slot="evidence-rail"
      className={cn(
        "rounded-card border border-glass-border bg-surface-elevated p-4 text-foreground",
        className,
      )}
      {...props}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Evidence rail</p>
          <p className="mt-1 text-xs leading-5 text-foreground-secondary">
            Source count, verification, privacy, missing proof, and freshness.
          </p>
        </div>
        <Badge variant={healthConfig.variant} appearance="light">
          <span className="[&_svg]:size-3.5">{healthConfig.icon}</span>
          {healthConfig.label}
        </Badge>
      </div>

      <div className="mt-4 grid grid-cols-2 border-y border-glass-border">
        <EvidenceRailMetric label="Total" value={evidenceCount} />
        <EvidenceRailMetric label="Verified" value={verifiedCount} />
        <EvidenceRailMetric label="Private" value={privateCount} />
        <EvidenceRailMetric label="Missing" value={missingCount + weakCount} />
      </div>

      {freshness && (
        <div className="mt-4 border-t border-glass-border pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
            Last checked
          </p>
          <p className="mt-1 text-sm text-foreground">{freshness}</p>
        </div>
      )}

      <div className="mt-4 space-y-2">
        <RailState
          icon={<ShieldCheck aria-hidden />}
          label="Verified proof"
          value={`${verifiedCount} sources`}
          tone="success"
        />
        <RailState
          icon={<Lock aria-hidden />}
          label="Private proof"
          value={`${privateCount} items`}
          tone={privateCount > 0 ? "neutral" : "muted"}
        />
        <RailState
          icon={<AlertTriangle aria-hidden />}
          label="Needs repair"
          value={`${missingCount + weakCount} gaps`}
          tone={missingCount + weakCount > 0 ? "warning" : "muted"}
        />
      </div>

      {nextAction ?? (
        <Button
          className="mt-4 w-full"
          size="sm"
          variant={missingCount + weakCount > 0 ? "primary" : "secondary"}
        >
          {missingCount + weakCount > 0 ? "Repair evidence" : "Review sources"}
        </Button>
      )}
    </aside>
  );
}

function EvidenceRailMetric({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="px-3 py-3 even:border-l even:border-glass-border [&:nth-child(n+3)]:border-t [&:nth-child(n+3)]:border-glass-border">
      <p className="text-lg font-semibold tabular-nums text-foreground">
        {value}
      </p>
      <p className="mt-0.5 text-xs text-foreground-secondary">{label}</p>
    </div>
  );
}

function RailState({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: "success" | "warning" | "neutral" | "muted";
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-control px-2 py-2 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <span
          className={cn(
            "inline-flex shrink-0 text-foreground-secondary [&_svg]:size-4",
            tone === "success" && "text-success",
            tone === "warning" && "text-warning",
            tone === "muted" && "opacity-55",
          )}
        >
          {icon}
        </span>
        <span className="truncate text-foreground-secondary">{label}</span>
      </span>
      <span className="shrink-0 text-xs font-medium tabular-nums text-foreground">
        {value}
      </span>
    </div>
  );
}
