import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";
import type { DiscoveryBuilderProfile } from "@/services/discoverySearchService";

/**
 * Server-component card used by `/at/[school]` and `/in/buffalo` directory
 * routes. Mirrors the shape of `BuilderResultCard` in `DiscoverSearchScreen`
 * — same Card composition, same density meter, same chip layout. No client
 * state.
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
    <Card variant="panel" radius="xl" padding="lg">
      <CardHeader className="mb-0 flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card text-[14px] font-semibold text-foreground">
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
              <CardTitle as="h2" className="truncate text-[18px]">
                {builder.name}
              </CardTitle>
              <p className="truncate text-[13px] text-foreground-secondary">
                @{builder.handle}
                {builder.school ? ` · ${builder.school}` : ""}
                {builder.graduationYear ? ` · ${builder.graduationYear}` : ""}
              </p>
            </div>
          </div>
          {builder.oneLiner && (
            <CardDescription className="mt-4 max-w-2xl">
              {builder.oneLiner}
            </CardDescription>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 md:min-w-[140px]">
          <div className="text-right">
            <CardMeta>Density</CardMeta>
            <p className="mt-0.5 text-[22px] font-semibold leading-none tabular-nums text-foreground">
              {density}
              <span className="text-[12px] font-normal text-foreground-tertiary">
                {" "}
                /100
              </span>
            </p>
          </div>
          <div className="h-1 w-24 overflow-hidden rounded-full bg-card">
            <div
              className="h-full rounded-full bg-foreground"
              style={{ width: `${density}%` }}
              aria-hidden
            />
          </div>
          <div className="flex gap-2">
            <Badge variant="info" appearance="light" size="sm">
              {builder.projectCount} projects
            </Badge>
            <Badge variant="success" appearance="light" size="sm">
              {builder.vouchCount} vouches
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="mt-5">
        {builder.matchReasons.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {builder.matchReasons.map((reason) => (
              <Badge
                key={reason}
                variant="info"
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
          <div className="grid gap-3 md:grid-cols-2">
            {builder.projects.slice(0, 2).map((project) => (
              <Card
                key={project.id}
                variant="minimal"
                radius="md"
                padding="md"
                className="border-border bg-background"
              >
                <CardTitle className="text-[13px]">{project.title}</CardTitle>
                <CardDescription className="mt-1 text-[12px] leading-5">
                  {[project.stage, ...project.evidenceTypes]
                    .filter(Boolean)
                    .join(" · ")}
                </CardDescription>
              </Card>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {builder.skills.slice(0, 6).map((skill) => (
            <Badge key={skill} variant="secondary" appearance="light" size="sm">
              {skill}
            </Badge>
          ))}
        </div>
        <Link
          href={`/b/${builder.handle}`}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
        >
          View proof
          <ArrowRight size={14} strokeWidth={2} />
        </Link>
      </CardFooter>
    </Card>
  );
}
