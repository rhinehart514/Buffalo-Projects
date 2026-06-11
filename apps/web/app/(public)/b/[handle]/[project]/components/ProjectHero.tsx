import { ProofActionBar } from "../../ProofActionBar";
import { ClickableArtifactLinks } from "../ClickableArtifactLinks";

import { AskRespondButton } from "./AskRespondButton";

import {
  Card,
  CardDescription,
  CardMeta,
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
  packetAsk: string | undefined;
  supportingUrls: string[];
  /** One plain-English line telling the reviewer where to start. */
  orientation: string;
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
  orientation,
  contactLink,
  projectPageUrl,
}: Props) {
  const canEmbedArtifact = canEmbedProjectUrl(project.projectUrl);
  // Only reserve a media frame when there's an actual visual to show. A
  // cover image or an embeddable URL fills the frame; a plain external link
  // does not — it already lives in the artifact-link row below, so showing a
  // giant empty "opens in a new tab" box is dead space.
  const hasVisual =
    canEmbedArtifact || Boolean(project.coverImageUrl && !project.projectUrl);

  return (
    <PublicProjectHero
      // Shared element: the profile grid's project card grows into this
      // hero during navigation (view transition). Must mirror the card's
      // name in ProjectGrid exactly.
      style={{ viewTransitionName: `vt-project-${project.id}` }}
      maker={builder.name}
      title={project.title}
      claim={project.description || packetAsk}
      visibility={visibility}
      evidenceCount={evidencePointCount}
      primaryInspectionHref={primaryInspectionHref}
      primaryInspectionLabel={
        project.projectUrl
          ? "Open the live work"
          : project.githubRepoUrl
            ? "Open source code"
            : "See the work"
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
            {hasVisual ? (
              <Card
                variant="minimal"
                padding="none"
                radius="md"
                className="overflow-hidden bg-background"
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
          {/*
            Start-here aside. When the builder has a current ask, that is the
            single highest-value thing a reviewer can act on, so it leads here
            above the fold — with its own Respond CTA — and is the page's only
            home for the ask. Otherwise we show one plain-English line on where
            to begin. No numbered "how to read this page" instructions: show
            the work, don't explain the page.
          */}
          <aside>
            <Card
              variant="panel"
              padding="sm"
              radius="md"
              className="flex flex-col gap-3"
            >
              {packetAsk ? (
                <>
                  <div>
                    <CardMeta>What they&rsquo;re asking</CardMeta>
                    <p className="mt-1.5 text-sm leading-6 text-foreground">
                      {packetAsk}
                    </p>
                  </div>
                  {contactLink ? (
                    <AskRespondButton
                      contactLink={contactLink}
                      handle={handle}
                      projectId={project.id}
                    />
                  ) : null}
                </>
              ) : (
                <CardMeta>Start here</CardMeta>
              )}
              {/* One plain-English orientation line, always shown — under the
                  ask when one exists, on its own otherwise. */}
              <div className={packetAsk ? "border-t border-border pt-3" : ""}>
                <CardDescription className="text-xs leading-5">
                  {orientation}
                </CardDescription>
              </div>
            </Card>
          </aside>
        </div>
      }
    />
  );
}
