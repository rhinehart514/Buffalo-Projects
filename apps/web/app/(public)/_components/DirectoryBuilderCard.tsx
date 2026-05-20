import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";

import { Badge, Surface } from "@/components/ui-next";
import type { DiscoveryBuilderProfile } from "@/services/discoverySearchService";

/**
 * Server-component card used by `/at/[school]` and `/in/buffalo` directory
 * routes. Mirrors the shape of `BuilderResultCard` in `DiscoverSearchScreen`
 * — same Surface, same density meter, same chip layout. No client state.
 */
export function DirectoryBuilderCard({
  builder,
}: {
  builder: DiscoveryBuilderProfile;
}) {
  const density = Math.max(
    0,
    Math.min(100, Math.round(builder.proofDensityScore)),
  );
  return (
    <Surface as="article" variant="glass" radius="xl" padding="lg">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-glass-border bg-surface-elevated text-[14px] font-semibold text-primary">
              {builder.avatarUrl ? (
                <img
                  src={builder.avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                builder.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[18px] font-semibold text-foreground">
                {builder.name}
              </h2>
              <p className="truncate text-[13px] text-foreground-secondary">
                @{builder.handle}
                {builder.school ? ` · ${builder.school}` : ""}
                {builder.graduationYear ? ` · ${builder.graduationYear}` : ""}
              </p>
            </div>
          </div>
          {builder.oneLiner && (
            <p className="mt-4 max-w-2xl text-[14px] leading-6 text-foreground-secondary">
              {builder.oneLiner}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 md:min-w-[140px]">
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
              Density
            </p>
            <p className="mt-0.5 text-[22px] font-semibold leading-none tabular-nums text-foreground">
              {density}
              <span className="text-[12px] font-normal text-foreground-tertiary">
                {" "}
                /100
              </span>
            </p>
          </div>
          <div className="h-1 w-24 overflow-hidden rounded-full bg-glass-fill-strong">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${density}%` }}
              aria-hidden
            />
          </div>
          <div className="flex gap-2">
            <Badge variant="blue" appearance="light" size="sm">
              {builder.projectCount} projects
            </Badge>
            <Badge variant="success" appearance="light" size="sm">
              {builder.vouchCount} vouches
            </Badge>
          </div>
        </div>
      </div>

      {builder.matchReasons.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {builder.matchReasons.map((reason) => (
            <Badge
              key={reason}
              variant="blue"
              appearance="light"
              size="md"
              className="gap-1.5"
            >
              <CheckCircle2 size={12} strokeWidth={2} />
              {reason}
            </Badge>
          ))}
        </div>
      )}

      {builder.projects.length > 0 && (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {builder.projects.slice(0, 2).map((project) => (
            <Surface
              key={project.id}
              variant="ghost"
              radius="md"
              padding="md"
              className="border border-glass-border bg-background"
            >
              <p className="text-[13px] font-semibold text-foreground">
                {project.title}
              </p>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                {[project.stage, ...project.evidenceTypes]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </Surface>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {builder.skills.slice(0, 6).map((skill) => (
            <Badge key={skill} variant="secondary" appearance="light" size="sm">
              {skill}
            </Badge>
          ))}
        </div>
        <Link
          href={`/b/${builder.handle}`}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:text-primary/80"
        >
          View proof
          <ArrowRight size={14} strokeWidth={2} />
        </Link>
      </div>
    </Surface>
  );
}
