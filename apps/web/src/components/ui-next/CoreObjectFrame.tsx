/**
 * CoreObjectFrame - shared identity grammar for projects, evidence, sources,
 * sends, vouches, review items, voice logs, and signals.
 */

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge, type BadgeProps } from "./Badge";

import { cn } from "@/lib/utils";

type ObjectFrameDensity = "compact" | "comfortable";

export interface CoreObjectFrameProps extends ComponentPropsWithoutRef<"div"> {
  eyebrow?: string;
  title: string;
  description?: string;
  owner?: ReactNode;
  source?: ReactNode;
  timestamp?: ReactNode;
  visibility?: ReactNode;
  evidenceCount?: number;
  strongestArtifact?: ReactNode;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
  icon?: ReactNode;
  trustState?: BadgeProps["variant"];
  trustLabel?: string;
  readinessState?: BadgeProps["variant"];
  readinessLabel?: string;
  reviewState?: BadgeProps["variant"];
  reviewLabel?: string;
  density?: ObjectFrameDensity;
}

export function CoreObjectFrame({
  eyebrow,
  title,
  description,
  owner,
  source,
  timestamp,
  visibility,
  evidenceCount,
  strongestArtifact,
  primaryAction,
  secondaryAction,
  icon,
  trustState,
  trustLabel,
  readinessState,
  readinessLabel,
  reviewState,
  reviewLabel,
  density = "comfortable",
  className,
  children,
  ...props
}: CoreObjectFrameProps) {
  const compact = density === "compact";

  return (
    <div
      data-slot="core-object-frame"
      className={cn(
        "flex min-w-0 flex-col text-foreground",
        compact ? "gap-3" : "gap-4",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 gap-3">
          {icon && (
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control border border-border bg-muted/45 text-foreground-secondary [&_svg]:size-4">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {eyebrow && (
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                  {eyebrow}
                </span>
              )}
              {trustState && trustLabel && (
                <Badge variant={trustState} appearance="light" size="sm">
                  {trustLabel}
                </Badge>
              )}
              {readinessState && readinessLabel && (
                <Badge variant={readinessState} appearance="light" size="sm">
                  {readinessLabel}
                </Badge>
              )}
              {reviewState && reviewLabel && (
                <Badge variant={reviewState} appearance="light" size="sm">
                  {reviewLabel}
                </Badge>
              )}
            </div>
            <div className={compact ? "mt-1" : "mt-2"}>
              <h3
                className={cn(
                  "font-semibold leading-snug tracking-normal text-foreground",
                  compact ? "text-sm" : "text-lg",
                )}
              >
                {title}
              </h3>
              {description && (
                <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
                  {description}
                </p>
              )}
            </div>
          </div>
        </div>
        {(primaryAction || secondaryAction) && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0 sm:justify-end">
            {secondaryAction}
            {primaryAction}
          </div>
        )}
      </div>

      {(owner ||
        source ||
        timestamp ||
        visibility ||
        typeof evidenceCount === "number") && (
        <dl className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-foreground-secondary">
          {owner && <ObjectMetaItem label="Owner">{owner}</ObjectMetaItem>}
          {source && <ObjectMetaItem label="Source">{source}</ObjectMetaItem>}
          {timestamp && (
            <ObjectMetaItem label="Updated">{timestamp}</ObjectMetaItem>
          )}
          {visibility && (
            <ObjectMetaItem label="Visibility">{visibility}</ObjectMetaItem>
          )}
          {typeof evidenceCount === "number" && (
            <ObjectMetaItem label="Evidence">
              {evidenceCount} sources
            </ObjectMetaItem>
          )}
        </dl>
      )}

      {strongestArtifact && (
        <div className="border-t border-border pt-3">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
            Strongest artifact
          </p>
          <div className="text-sm text-foreground">{strongestArtifact}</div>
        </div>
      )}

      {children}
    </div>
  );
}

interface ObjectMetaItemProps extends ComponentPropsWithoutRef<"div"> {
  label: string;
}

function ObjectMetaItem({
  label,
  className,
  children,
  ...props
}: ObjectMetaItemProps) {
  return (
    <div className={cn("flex items-center gap-1.5", className)} {...props}>
      <dt className="font-medium text-foreground-secondary/75">{label}</dt>
      <dd className="text-foreground-secondary">{children}</dd>
    </div>
  );
}
