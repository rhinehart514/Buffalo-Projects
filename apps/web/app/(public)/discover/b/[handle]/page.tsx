import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DiscoveryProfileActions } from "./DiscoveryProfileActions";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  EmptyState,
  MetricTile,
} from "@/components/ui-next";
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
      <EmptyState
        title="No public indexed projects yet"
        description="This builder has not shared project evidence with discovery yet."
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {projects.map((project) => (
        <Card key={project.id} variant="evidence">
          <CardHeader className="mb-0">
            <CardTitle as="h2" className="text-[16px]">
              {project.title}
            </CardTitle>
            <CardDescription className="text-[13px]">
              {[project.stage, ...project.evidenceTypes]
                .filter(Boolean)
                .join(" · ")}
            </CardDescription>
          </CardHeader>
          {project.skills.length > 0 && (
            <CardContent className="mt-4 flex-row flex-wrap gap-2">
              {project.skills.slice(0, 6).map((skill) => (
                <Badge key={skill} variant="secondary" appearance="light">
                  {skill}
                </Badge>
              ))}
            </CardContent>
          )}
        </Card>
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
        <Button asChild variant="link" size="sm">
          <Link href="/discover/results">Back to discovery results</Link>
        </Button>

        <Card variant="raised" padding="xl" className="mt-8 md:p-8">
          <CardHeader className="mb-0 gap-5 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card text-[22px] font-semibold text-foreground">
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
                  <CardTitle
                    as="h1"
                    className="text-[34px] font-semibold tracking-normal"
                  >
                    {builder.name}
                  </CardTitle>
                  <CardDescription className="mt-1 text-[14px]">
                    @{builder.handle}
                    {builder.school ? ` · ${builder.school}` : ""}
                    {builder.graduationYear
                      ? ` · ${builder.graduationYear}`
                      : ""}
                  </CardDescription>
                </div>
              </div>
              {builder.oneLiner && (
                <CardDescription className="mt-6 max-w-2xl text-[16px] leading-7">
                  {builder.oneLiner}
                </CardDescription>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center md:w-[260px]">
              <MetricTile
                value={builder.projectCount}
                label="Projects"
                className="p-3 [&_p:first-child]:text-[18px] [&_p:first-child]:leading-none"
              />
              <MetricTile
                value={builder.vouchCount}
                label="Vouches"
                className="p-3 [&_p:first-child]:text-[18px] [&_p:first-child]:leading-none"
              />
              <MetricTile
                value={builder.proofDensityScore}
                label="Proof"
                className="p-3 [&_p:first-child]:text-[18px] [&_p:first-child]:leading-none"
              />
            </div>
          </CardHeader>

          {builder.skills.length > 0 && (
            <CardContent className="mt-6 flex-row flex-wrap gap-2">
              {builder.skills.map((skill) => (
                <Badge key={skill} variant="info" appearance="light">
                  {skill}
                </Badge>
              ))}
            </CardContent>
          )}

          <CardFooter className="mt-8 gap-3">
            <Button asChild variant="secondary">
              <Link href={`/b/${builder.handle}`}>Open public page</Link>
            </Button>
          </CardFooter>
          <div className="mt-5">
            <DiscoveryProfileActions
              builderId={builder.id}
              builderName={builder.name}
            />
          </div>
        </Card>

        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <CardMeta>Evidence</CardMeta>
              <h2 className="mt-2 text-[20px] font-semibold text-foreground">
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
