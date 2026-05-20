import { ShareButton } from "../../ShareButton";
import { ClickableArtifactLinks } from "../ClickableArtifactLinks";

import type { InspectStep } from "./projectProofHelpers";

import {
  PublicProjectHero,
  type PublicProofVisibility,
} from "@/components/ui-next";
import type { Builder, Project } from "@/types/accelerator";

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
}: Props) {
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
          ? "Open live artifact"
          : project.githubRepoUrl
            ? "Inspect source"
            : "Inspect proof"
      }
      secondaryAction={
        <div className="flex flex-wrap items-center gap-2">
          <ShareButton />
          {contactLink ? (
            <a
              href={contactLink.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center rounded-button border border-glass-border bg-surface-elevated px-3 text-xs font-medium text-foreground transition-colors hover:border-glass-border-hover"
            >
              {contactLink.label}
            </a>
          ) : null}
        </div>
      }
      strongestArtifact={
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4">
            {hasPreview ? (
              <div className="overflow-hidden rounded-panel border border-glass-border bg-background">
                {project.coverImageUrl && !project.projectUrl ? (
                  <img
                    src={project.coverImageUrl}
                    alt={project.title}
                    className="aspect-video w-full object-cover"
                  />
                ) : null}
                {project.projectUrl ? (
                  <iframe
                    src={project.projectUrl}
                    title={`${project.title} preview`}
                    className="aspect-video w-full border-0"
                    sandbox="allow-scripts allow-same-origin"
                    loading="lazy"
                  />
                ) : null}
              </div>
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
          <aside className="space-y-4 rounded-panel border border-glass-border bg-background p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
                Reviewer brief
              </p>
              <p className="mt-2 text-sm leading-6 text-foreground">
                {packetAsk}
              </p>
            </div>
            <ol className="space-y-3">
              {inspectSteps.map((step, index) => (
                <li key={step.label} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-glass-border text-[11px] font-semibold text-foreground-secondary">
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-foreground">
                      {step.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-foreground-secondary">
                      {step.detail}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      }
    />
  );
}
