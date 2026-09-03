/**
 * Public work record surfaces.
 *
 * Reviewer-facing primitives for public profiles and project work pages. These
 * keep public pages source-first instead of portfolio-decoration-first.
 */

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { ExternalLink } from "@/icons";
import { cn } from "@/lib/utils";

export type PublicProofVisibility = "public" | "link-only" | "private";

export interface FeaturedProjectProofProps extends ComponentPropsWithoutRef<"article"> {
  title: string;
  claim?: string;
  maker?: string;
  href?: string;
  actionLabel?: string;
  artifactLabel?: string;
  strongestArtifact?: ReactNode;
  /**
   * Replaces the internally-built anchor action. Lets the app layer pass a
   * router-aware link (e.g. a view-transition Link) while this primitive
   * stays router-agnostic.
   */
  action?: ReactNode;
  /**
   * Renders without its own Surface chrome, for placement inside a parent
   * frame — the identity record embeds the strongest work as a flat region,
   * never as a card inside a card.
   */
  embedded?: boolean;
}

export function FeaturedProjectProof({
  title,
  claim,
  maker,
  href,
  actionLabel = "Open work",
  artifactLabel = "Backed by",
  strongestArtifact,
  action,
  embedded = false,
  className,
  ...props
}: FeaturedProjectProofProps) {
  const resolvedAction =
    action ??
    (href ? (
      <ButtonLink href={href} size="sm" variant="secondary">
        {actionLabel}
        <ExternalLink aria-hidden />
      </ButtonLink>
    ) : null);

  const body = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold tracking-normal text-foreground">
            {title}
          </h3>
          {claim && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-secondary">
              {claim}
            </p>
          )}
        </div>
        {resolvedAction}
      </div>

      {strongestArtifact && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="eyebrow-strong">{artifactLabel}</p>
          <div className="mt-1 text-sm leading-6 text-foreground">
            {strongestArtifact}
          </div>
        </div>
      )}

      {maker && (
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-foreground-secondary">
          <Badge variant="secondary" appearance="light">
            {maker}
          </Badge>
        </div>
      )}
    </>
  );

  if (embedded) {
    return (
      <article
        data-slot="featured-project-proof"
        className={cn("text-foreground", className)}
        {...props}
      >
        {body}
      </article>
    );
  }

  return (
    <Surface
      as="article"
      data-slot="featured-project-proof"
      variant="panel"
      radius="lg"
      padding="lg"
      className={cn("text-foreground", className)}
      {...props}
    >
      {body}
    </Surface>
  );
}
