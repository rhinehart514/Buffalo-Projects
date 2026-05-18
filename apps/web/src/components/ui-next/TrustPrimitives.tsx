/**
 * Trust primitives - proof readiness, repair, and send preparation.
 *
 * These are product-native primitives for Buffalo's proof workspace. They
 * replace generic stats and alert cards with exact readiness, trust-gap, and
 * send decisions.
 */

import {
  AlertTriangle,
  Check,
  Eye,
  Link2,
  Lock,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";
import { Button } from "./Button";
import { Card, CardDescription, CardMeta, CardTitle } from "./Card";
import { Surface } from "./Surface";

import { cn } from "@/lib/utils";

type ReadinessStatus = "ready" | "not-ready" | "blocked";
type ReadinessCheckStatus = "ready" | "missing" | "risk" | "private";
type TrustGapSeverity = "warning" | "danger" | "info";

const READINESS_COPY: Record<
  ReadinessStatus,
  { label: string; badge: BadgeProps["variant"]; icon: ReactNode }
> = {
  ready: {
    label: "Ready to send",
    badge: "success",
    icon: <ShieldCheck aria-hidden />,
  },
  "not-ready": {
    label: "Needs proof",
    badge: "warning",
    icon: <AlertTriangle aria-hidden />,
  },
  blocked: {
    label: "Blocked",
    badge: "destructive",
    icon: <Lock aria-hidden />,
  },
};

const CHECK_STYLES: Record<
  ReadinessCheckStatus,
  {
    label: string;
    badge: BadgeProps["variant"];
    icon: ReactNode;
    className: string;
  }
> = {
  ready: {
    label: "Ready",
    badge: "success",
    icon: <Check aria-hidden />,
    className: "border-success/20 bg-success/10 text-success",
  },
  missing: {
    label: "Missing",
    badge: "warning",
    icon: <AlertTriangle aria-hidden />,
    className: "border-warning/20 bg-warning/10 text-warning",
  },
  risk: {
    label: "Risk",
    badge: "destructive",
    icon: <AlertTriangle aria-hidden />,
    className: "border-destructive/20 bg-destructive/10 text-destructive",
  },
  private: {
    label: "Private",
    badge: "secondary",
    icon: <Lock aria-hidden />,
    className: "border-glass-border bg-glass-fill text-foreground-secondary",
  },
};

export interface ReadinessCheck {
  label: string;
  status: ReadinessCheckStatus;
  description?: string;
}

export interface ReadinessGateProps extends ComponentPropsWithoutRef<"section"> {
  status: ReadinessStatus;
  title: string;
  description?: string;
  checks: ReadinessCheck[];
  nextAction?: ReactNode;
  secondaryAction?: ReactNode;
}

export function ReadinessGate({
  status,
  title,
  description,
  checks,
  nextAction,
  secondaryAction,
  className,
  ...props
}: ReadinessGateProps) {
  const state = READINESS_COPY[status];

  return (
    <Surface
      as="section"
      data-slot="readiness-gate"
      variant={status === "ready" ? "accent" : "solid"}
      radius="xl"
      padding="lg"
      className={cn("space-y-5", className)}
      {...props}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge variant={state.badge} appearance="light">
            <span className="[&_svg]:size-3.5">{state.icon}</span>
            {state.label}
          </Badge>
          <h3 className="mt-3 text-xl font-semibold tracking-normal text-foreground">
            {title}
          </h3>
          {description && (
            <p className="mt-2 max-w-xl text-sm leading-6 text-foreground-secondary">
              {description}
            </p>
          )}
        </div>
        {(nextAction || secondaryAction) && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {secondaryAction}
            {nextAction}
          </div>
        )}
      </div>

      <div className="grid gap-2">
        {checks.map((check) => {
          const checkState = CHECK_STYLES[check.status];

          return (
            <div
              key={`${check.label}-${check.status}`}
              className="flex min-w-0 items-start gap-3 rounded-panel border border-glass-border bg-background p-3"
            >
              <span
                className={cn(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border [&_svg]:size-3.5",
                  checkState.className,
                )}
              >
                {checkState.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">
                    {check.label}
                  </p>
                  <Badge
                    variant={checkState.badge}
                    appearance="light"
                    size="sm"
                  >
                    {checkState.label}
                  </Badge>
                </div>
                {check.description && (
                  <p className="mt-1 text-xs leading-5 text-foreground-secondary">
                    {check.description}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Surface>
  );
}

export interface TrustGapCardProps extends ComponentPropsWithoutRef<"div"> {
  title: string;
  severity?: TrustGapSeverity;
  gap: string;
  whyItMatters: string;
  reviewerImpact?: string;
  repairAction?: ReactNode;
  dismissAction?: ReactNode;
}

export function TrustGapCard({
  title,
  severity = "warning",
  gap,
  whyItMatters,
  reviewerImpact,
  repairAction,
  dismissAction,
  className,
  ...props
}: TrustGapCardProps) {
  const badgeVariant =
    severity === "danger"
      ? "destructive"
      : severity === "info"
        ? "info"
        : "warning";

  return (
    <Card
      data-slot="trust-gap-card"
      variant={severity === "danger" ? "warning" : "default"}
      padding="md"
      className={cn(
        "border-warning/20 bg-warning/10",
        severity === "danger" && "border-destructive/20 bg-destructive/10",
        severity === "info" && "border-info/20 bg-info/10",
        className,
      )}
      {...props}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <CardMeta>Trust gap</CardMeta>
          <CardTitle className="mt-2">{title}</CardTitle>
        </div>
        <Badge variant={badgeVariant} appearance="light">
          Fix first
        </Badge>
      </div>

      <div className="mt-4 grid gap-3 text-sm leading-6">
        <div>
          <p className="font-medium text-foreground">Gap</p>
          <CardDescription>{gap}</CardDescription>
        </div>
        <div>
          <p className="font-medium text-foreground">Why it matters</p>
          <CardDescription>{whyItMatters}</CardDescription>
        </div>
        {reviewerImpact && (
          <div>
            <p className="font-medium text-foreground">Reviewer impact</p>
            <CardDescription>{reviewerImpact}</CardDescription>
          </div>
        )}
      </div>

      {(repairAction || dismissAction) && (
        <div className="mt-5 flex flex-wrap gap-2">
          {repairAction}
          {dismissAction}
        </div>
      )}
    </Card>
  );
}

export interface SendKitProps extends ComponentPropsWithoutRef<"section"> {
  audience: string;
  strongestLink: string;
  snippet: string;
  privacyWarning?: string;
  vouchAsk?: string;
  signalToWatch?: string;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
}

export function SendKit({
  audience,
  strongestLink,
  snippet,
  privacyWarning,
  vouchAsk,
  signalToWatch,
  primaryAction,
  secondaryAction,
  className,
  ...props
}: SendKitProps) {
  return (
    <Surface
      as="section"
      data-slot="send-kit"
      variant="raised"
      radius="xl"
      padding="lg"
      className={cn("space-y-5", className)}
      {...props}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant="primary" appearance="light">
            <Send aria-hidden className="size-3.5" />
            Send kit
          </Badge>
          <h3 className="mt-3 text-xl font-semibold tracking-normal text-foreground">
            Prepared for {audience}
          </h3>
        </div>
        {(primaryAction || secondaryAction) && (
          <div className="flex flex-wrap gap-2">
            {secondaryAction}
            {primaryAction}
          </div>
        )}
      </div>

      <div className="grid gap-3">
        <SendKitItem
          icon={<Link2 aria-hidden />}
          label="Strongest link"
          value={strongestLink}
        />
        <SendKitItem
          icon={<Send aria-hidden />}
          label="Snippet"
          value={snippet}
        />
        {privacyWarning && (
          <SendKitItem
            icon={<Lock aria-hidden />}
            label="Privacy warning"
            value={privacyWarning}
            tone="warning"
          />
        )}
        {vouchAsk && (
          <SendKitItem
            icon={<ShieldCheck aria-hidden />}
            label="Vouch ask"
            value={vouchAsk}
          />
        )}
        {signalToWatch && (
          <SendKitItem
            icon={<Eye aria-hidden />}
            label="Signal to watch"
            value={signalToWatch}
          />
        )}
      </div>
    </Surface>
  );
}

function SendKitItem({
  icon,
  label,
  value,
  tone = "default",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone?: "default" | "warning";
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-start gap-3 rounded-panel border border-glass-border bg-background p-3",
        tone === "warning" && "border-warning/20 bg-warning/10",
      )}
    >
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-glass-border bg-surface-elevated text-foreground-secondary [&_svg]:size-4">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
          {label}
        </p>
        <p className="mt-1 text-sm leading-6 text-foreground">{value}</p>
      </div>
    </div>
  );
}

export function DefaultSendKitActions() {
  return (
    <>
      <Button size="sm" variant="secondary">
        Copy snippet
      </Button>
      <Button size="sm" rightIcon={<Send aria-hidden />}>
        Draft send
      </Button>
    </>
  );
}
