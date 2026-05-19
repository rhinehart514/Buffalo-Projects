import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DiscoveryProfileActions } from "./DiscoveryProfileActions";

import { Badge, Button } from "@/components/ui-next";
import {
  getDiscoveryBuilderProfileByHandle,
  type DiscoveryBuilderProfile,
} from "@/services/discoverySearchService";

interface PageProps {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ orgType?: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { handle } = await params;
  return {
    title: `${handle} Discovery Profile | Buffalo Projects`,
    description:
      "A proof-backed Buffalo Projects builder profile for organization discovery.",
  };
}

function ProjectEvidenceList({
  projects,
}: {
  projects: DiscoveryBuilderProfile["projects"];
}) {
  if (!projects.length) {
    return (
      <div className="rounded-[20px] border border-glass-border bg-glass-fill p-5 text-[14px] text-foreground-secondary">
        This builder has no public indexed projects yet.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {projects.map((project) => (
        <article
          key={project.id}
          className="rounded-[20px] border border-glass-border bg-glass-fill p-5"
        >
          <h2 className="text-[16px] font-semibold text-foreground">
            {project.title}
          </h2>
          <p className="mt-2 text-[13px] text-foreground-secondary">
            {[project.stage, ...project.evidenceTypes]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {project.skills.slice(0, 6).map((skill) => (
              <Badge key={skill} variant="secondary" appearance="light">
                {skill}
              </Badge>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

export default async function DiscoveryBuilderPage({
  params,
  searchParams,
}: PageProps) {
  const [{ handle }, query] = await Promise.all([params, searchParams]);
  const orgType =
    query.orgType === "accelerator" ||
    query.orgType === "investor" ||
    query.orgType === "grant" ||
    query.orgType === "mentor"
      ? query.orgType
      : "recruiter";
  const builder = await getDiscoveryBuilderProfileByHandle(handle, orgType);

  if (!builder) {
    notFound();
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-[960px] px-6 py-10">
        <Link
          href="/discover/results"
          className="text-[13px] font-medium text-foreground-secondary hover:text-foreground"
        >
          Back to discovery results
        </Link>

        <section className="mt-8 rounded-[24px] border border-glass-border bg-glass-fill p-6 backdrop-blur-2xl md:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-glass-border bg-surface-elevated text-[22px] font-semibold text-primary">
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
                  <h1 className="text-[34px] font-semibold tracking-[-0.02em] text-foreground">
                    {builder.name}
                  </h1>
                  <p className="mt-1 text-[14px] text-foreground-secondary">
                    @{builder.handle}
                    {builder.school ? ` · ${builder.school}` : ""}
                    {builder.graduationYear
                      ? ` · ${builder.graduationYear}`
                      : ""}
                  </p>
                </div>
              </div>
              {builder.oneLiner && (
                <p className="mt-6 max-w-2xl text-[16px] leading-7 text-foreground-secondary">
                  {builder.oneLiner}
                </p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center md:w-[260px]">
              <div className="rounded-panel border border-divider bg-background p-3">
                <p className="text-[18px] font-semibold text-foreground">
                  {builder.projectCount}
                </p>
                <p className="mt-1 text-[11px] text-foreground-secondary">
                  Projects
                </p>
              </div>
              <div className="rounded-panel border border-divider bg-background p-3">
                <p className="text-[18px] font-semibold text-foreground">
                  {builder.vouchCount}
                </p>
                <p className="mt-1 text-[11px] text-foreground-secondary">
                  Vouches
                </p>
              </div>
              <div className="rounded-panel border border-divider bg-background p-3">
                <p className="text-[18px] font-semibold text-foreground">
                  {builder.proofDensityScore}
                </p>
                <p className="mt-1 text-[11px] text-foreground-secondary">
                  Proof
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {builder.skills.map((skill) => (
              <Badge key={skill} variant="blue" appearance="light">
                {skill}
              </Badge>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="secondary">
              <Link href={`/b/${builder.handle}`}>Open public page</Link>
            </Button>
          </div>
          <div className="mt-5">
            <DiscoveryProfileActions
              builderId={builder.id}
              builderName={builder.name}
            />
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-[20px] font-semibold text-foreground">
                Indexed project evidence
              </h2>
              <p className="mt-1 text-[14px] text-foreground-secondary">
                Public proof surfaced through the builder consent settings.
              </p>
            </div>
          </div>
          <ProjectEvidenceList projects={builder.projects} />
        </section>
      </div>
    </div>
  );
}
