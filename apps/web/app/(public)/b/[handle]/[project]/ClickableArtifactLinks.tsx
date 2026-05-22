"use client";

import { ExternalLink, FileText, Github } from "lucide-react";
import type { ComponentType, SVGProps } from "react";

import { Badge } from "@/components/ui-next";
import { trackClick } from "@/lib/trackClick";

interface Props {
  githubRepoUrl?: string | null;
  projectUrl?: string | null;
  supportingUrls?: string[];
  handle: string;
  projectId: string;
  projectTitle: string;
}

function artifactLabel(value: string) {
  try {
    const url = new URL(value);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

interface ArtifactBadgeLinkProps {
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  onClick: () => void;
}

function ArtifactBadgeLink({
  href,
  icon: Icon,
  label,
  onClick,
}: ArtifactBadgeLinkProps) {
  return (
    <Badge
      asChild
      variant="secondary"
      appearance="light"
      size="lg"
      className="font-normal no-underline hover:border-border-hover hover:text-foreground"
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
      >
        <Icon strokeWidth={1.5} />
        <span>{label}</span>
      </a>
    </Badge>
  );
}

export function ClickableArtifactLinks({
  githubRepoUrl,
  projectUrl,
  supportingUrls = [],
  handle,
  projectId,
  projectTitle,
}: Props) {
  const hasGitHub = !!githubRepoUrl;
  const hasUrl = !!projectUrl;
  const supportingArtifacts = supportingUrls.filter(Boolean);

  if (!hasGitHub && !hasUrl && supportingArtifacts.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {hasGitHub && githubRepoUrl && (
        <ArtifactBadgeLink
          href={githubRepoUrl}
          icon={Github}
          label="GitHub"
          onClick={() =>
            trackClick({
              type: "github",
              handle,
              projectId,
              projectTitle,
              targetUrl: githubRepoUrl,
            })
          }
        />
      )}
      {hasUrl && projectUrl && (
        <ArtifactBadgeLink
          href={projectUrl}
          icon={ExternalLink}
          label="Try it"
          onClick={() =>
            trackClick({
              type: "demo",
              handle,
              projectId,
              projectTitle,
              targetUrl: projectUrl,
            })
          }
        />
      )}
      {supportingArtifacts.map((url, index) => (
        <ArtifactBadgeLink
          key={`${url}-${index}`}
          href={url}
          icon={FileText}
          label={artifactLabel(url)}
          onClick={() =>
            trackClick({
              type: "supporting",
              handle,
              projectId,
              projectTitle,
              targetUrl: url,
            })
          }
        />
      ))}
    </div>
  );
}
