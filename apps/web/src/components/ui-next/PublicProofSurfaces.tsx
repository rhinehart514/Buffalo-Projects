/**
 * Public proof surfaces.
 *
 * Reviewer-facing primitives for public profiles and project proof pages. These
 * keep public pages evidence-first instead of portfolio-decoration-first.
 */

import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Link2,
  Lock,
  Send,
  UserRound,
  XCircle,
} from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Button } from "./Button";
import { CoreObjectFrame } from "./CoreObjectFrame";
import {
  ProofTimeline,
  type ProofTimelineEvidence,
  type ProofTimelineMilestone,
  type ProofTimelineQuestion,
} from "./ProjectProofWorkspace";
import { Surface } from "./Surface";

import { cn } from "@/lib/utils";

export type PublicProofVisibility = "public" | "link-only" | "private";
export type VouchBlockState =
  | "request"
  | "submitted"
  | "private"
  | "expired"
  | "invalid"
  | "success";

const VISIBILITY_COPY: Record<
  PublicProofVisibility,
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
    icon: <Link2 aria-hidden />,
  },
  private: {
    label: "Private",
    variant: "secondary",
    icon: <Lock aria-hidden />,
  },
};

const VOUCH_COPY: Record<
  VouchBlockState,
  { label: string; variant: BadgeProps["variant"]; icon: ReactNode }
> = {
  request: {
    label: "Vouch requested",
    variant: "info",
    icon: <Send aria-hidden />,
  },
  submitted: {
    label: "Submitted",
    variant: "info",
    icon: <Clock aria-hidden />,
  },
  private: {
    label: "Private",
    variant: "secondary",
    icon: <Lock aria-hidden />,
  },
  expired: {
    label: "Expired",
    variant: "warning",
    icon: <Clock aria-hidden />,
  },
  invalid: {
    label: "Invalid",
    variant: "destructive",
    icon: <XCircle aria-hidden />,
  },
  success: {
    label: "Verified vouch",
    variant: "success",
    icon: <CheckCircle2 aria-hidden />,
  },
};

export interface PublicProjectHeroProps extends ComponentPropsWithoutRef<"section"> {
  maker: string;
  title: string;
  claim: string;
  visibility: PublicProofVisibility;
  strongestArtifact: ReactNode;
  evidenceCount?: number;
  primaryInspectionLabel?: string;
  primaryInspectionHref?: string;
  secondaryAction?: ReactNode;
}

export function PublicProjectHero({
  maker,
  title,
  claim,
  visibility,
  strongestArtifact,
  evidenceCount,
  primaryInspectionLabel = "Inspect proof",
  primaryInspectionHref,
  secondaryAction,
  className,
  ...props
}: PublicProjectHeroProps) {
  const visibilityState = VISIBILITY_COPY[visibility];

  return (
    <Surface
      as="section"
      data-slot="public-project-hero"
      variant="raised"
      radius="xl"
      padding="lg"
      className={cn("overflow-hidden", className)}
      {...props}
    >
      <CoreObjectFrame
        eyebrow="Public proof"
        icon={<UserRound aria-hidden />}
        title={title}
        description={claim}
        owner={maker}
        visibility={
          <span className="inline-flex items-center gap-1">
            <span className="[&_svg]:size-3">{visibilityState.icon}</span>
            {visibilityState.label}
          </span>
        }
        evidenceCount={evidenceCount}
        trustState="success"
        trustLabel="Evidence visible"
        reviewState={visibilityState.variant}
        reviewLabel={visibilityState.label}
        strongestArtifact={strongestArtifact}
        primaryAction={
          primaryInspectionHref ? (
            <Button asChild size="sm" rightIcon={<ExternalLink aria-hidden />}>
              <a href={primaryInspectionHref}>{primaryInspectionLabel}</a>
            </Button>
          ) : (
            <Button size="sm" rightIcon={<ExternalLink aria-hidden />}>
              {primaryInspectionLabel}
            </Button>
          )
        }
        secondaryAction={secondaryAction}
      />
    </Surface>
  );
}

export interface FeaturedProjectProofProps extends ComponentPropsWithoutRef<"article"> {
  title: string;
  claim: string;
  maker?: string;
  href?: string;
  readinessLabel?: string;
  evidenceCount?: number;
  openGapCount?: number;
  strongestArtifact: ReactNode;
}

export function FeaturedProjectProof({
  title,
  claim,
  maker,
  href,
  readinessLabel = "Reviewer ready",
  evidenceCount,
  openGapCount = 0,
  strongestArtifact,
  className,
  ...props
}: FeaturedProjectProofProps) {
  return (
    <article
      data-slot="featured-project-proof"
      className={cn(
        "rounded-card border border-glass-border bg-surface-elevated p-5 text-foreground",
        className,
      )}
      {...props}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge
            variant={openGapCount > 0 ? "warning" : "success"}
            appearance="light"
          >
            {readinessLabel}
          </Badge>
          <h3 className="mt-3 text-xl font-semibold tracking-normal text-foreground">
            {title}
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-secondary">
            {claim}
          </p>
        </div>
        {href && (
          <Button asChild size="sm" variant="secondary">
            <a href={href}>
              Open proof
              <ExternalLink aria-hidden />
            </a>
          </Button>
        )}
      </div>

      <div className="mt-5 border-t border-glass-border pt-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
          Strongest artifact
        </p>
        <div className="mt-1 text-sm leading-6 text-foreground">
          {strongestArtifact}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-foreground-secondary">
        {maker && (
          <Badge variant="secondary" appearance="light">
            {maker}
          </Badge>
        )}
        {typeof evidenceCount === "number" && (
          <Badge variant="info" appearance="light">
            {evidenceCount} evidence sources
          </Badge>
        )}
        <Badge
          variant={openGapCount > 0 ? "warning" : "success"}
          appearance="light"
        >
          {openGapCount} open gaps
        </Badge>
      </div>
    </article>
  );
}

export interface PublicProofTimelineProps extends ComponentPropsWithoutRef<"section"> {
  strongestArtifact?: ReactNode;
  milestones?: ProofTimelineMilestone[];
  evidence?: ProofTimelineEvidence[];
  questions?: ProofTimelineQuestion[];
}

export function PublicProofTimeline({
  strongestArtifact,
  milestones,
  evidence,
  questions,
  className,
  ...props
}: PublicProofTimelineProps) {
  return (
    <section data-slot="public-proof-timeline" className={className} {...props}>
      <ProofTimeline
        strongestArtifact={strongestArtifact}
        milestones={milestones}
        evidence={evidence}
        questions={questions}
      />
    </section>
  );
}

export interface VouchBlockProps extends ComponentPropsWithoutRef<"section"> {
  state: VouchBlockState;
  title: string;
  description: string;
  witness?: string;
  action?: ReactNode;
}

export function VouchBlock({
  state,
  title,
  description,
  witness,
  action,
  className,
  ...props
}: VouchBlockProps) {
  const status = VOUCH_COPY[state];

  return (
    <Surface
      as="section"
      data-slot="vouch-block"
      variant={state === "success" ? "accent" : "solid"}
      radius="xl"
      padding="lg"
      className={cn("space-y-4", className)}
      {...props}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant={status.variant} appearance="light">
            <span className="[&_svg]:size-3.5">{status.icon}</span>
            {status.label}
          </Badge>
          <h3 className="mt-3 text-lg font-semibold tracking-normal text-foreground">
            {title}
          </h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
            {description}
          </p>
        </div>
        {action}
      </div>
      {witness && (
        <div className="border-t border-glass-border pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
            Witness
          </p>
          <p className="mt-1 text-sm text-foreground">{witness}</p>
        </div>
      )}
    </Surface>
  );
}
