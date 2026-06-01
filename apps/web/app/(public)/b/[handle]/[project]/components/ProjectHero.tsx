import { ProofActionBar } from "../../ProofActionBar";
import { ClickableArtifactLinks } from "../ClickableArtifactLinks";

import type { InspectStep } from "./projectProofHelpers";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  CardTitle,
  PublicProjectHero,
  type PublicProofVisibility,
} from "@/components/ui-next";
import type { Builder, Project } from "@/types/domain";

interface Props {
  builder: Builder;
  project: Project;
  handle: string;
  visibility: PublicProofVisibility;
  evidencePointCount: number;
  primaryInspectionHref: string | undefined;
  packetAsk: string;
  supportingUrls: string[];
  hasPreview: boolean;
  inspectSteps: InspectStep[];
  contactLink: { href: string; label: string } | null;
  projectPageUrl: string;
}

function canEmbedProjectUrl(url: string | null | undefined): url is string {
  if (!url) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "www.youtube.com" ||
      parsed.hostname === "youtube.com" ||
      parsed.hostname === "player.vimeo.com"
    );
  } catch {
    return false;
  }
}

export function ProjectHero({
  builder,
  project,
  handle,
  visibility,
  evidencePointCount,
  primaryInspectionHref,
  packetAsk,
  supportingUrls,
  hasPreview,
  inspectSteps,
  contactLink,
  projectPageUrl,
}: Props) {
  const canEmbedArtifact = canEmbedProjectUrl(project.projectUrl);

  return (
    <PublicProjectHero
      maker={builder.name}
      title={project.title}
      claim={project.description || packetAsk}
      visibility={visibility}
      evidenceCount={evidencePointCount}
      primaryInspectionHref={primaryInspectionHref}
      primaryInspectionLabel={
        project.projectUrl
          ? "Open live work"
          : project.githubRepoUrl
            ? "Inspect source"
            : "Inspect work"
      }
      secondaryAction={
        <ProofActionBar
          name={builder.name}
          profileUrl={projectPageUrl}
          contactLink={contactLink}
          handle={builder.handle ?? ""}
          projectId={project.id}
          density="compact"
        />
      }
      strongestArtifact={
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex flex-col gap-4">
            {hasPreview ? (
              <Card
                variant="minimal"
                padding="none"
                radius="md"
                className="bg-background"
              >
                {project.coverImageUrl && !project.projectUrl ? (
                  <img
                    src={project.coverImageUrl}
                    alt={project.title}
                    className="aspect-video w-full object-cover"
                  />
                ) : null}
                {canEmbedArtifact ? (
                  <iframe
                    src={project.projectUrl}
                    title={`${project.title} preview`}
                    className="aspect-video w-full border-0"
                    sandbox="allow-scripts allow-same-origin"
                    loading="lazy"
                  />
                ) : null}
                {project.projectUrl && !canEmbedArtifact ? (
                  <div className="flex aspect-video flex-col justify-between p-5">
                    <div>
                      <CardMeta>Live work</CardMeta>
                      <CardDescription className="mt-3 max-w-md">
                        This work source opens in a new tab so reviewers see the
                        original page without an embedded-frame blocker.
                      </CardDescription>
                    </div>
                    <Button asChild variant="secondary" size="sm">
                      <a
                        href={project.projectUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open work
                      </a>
                    </Button>
                  </div>
                ) : null}
              </Card>
            ) : null}
            <ClickableArtifactLinks
              githubRepoUrl={project.githubRepoUrl}
              projectUrl={project.projectUrl}
              supportingUrls={supportingUrls}
              handle={handle}
              projectId={project.id}
              projectTitle={project.title}
            />
          </div>
          <aside>
            <Card variant="panel" padding="sm" radius="md">
              <CardHeader>
                <CardMeta>What to inspect</CardMeta>
                <CardDescription className="text-foreground">
                  {packetAsk}
                </CardDescription>
              </CardHeader>
              <CardContent className="gap-3">
                <ol className="flex flex-col gap-3">
                  {inspectSteps.map((step, index) => (
                    <li key={step.label} className="flex gap-3">
                      <Badge
                        variant="secondary"
                        appearance="light"
                        size="md"
                        shape="circle"
                        className="shrink-0 tabular-nums"
                      >
                        {index + 1}
                      </Badge>
                      <div>
                        <CardTitle as="h3" className="text-sm">
                          {step.label}
                        </CardTitle>
                        <CardDescription className="mt-0.5 text-xs leading-5">
                          {step.detail}
                        </CardDescription>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </aside>
        </div>
      }
    />
  );
}
