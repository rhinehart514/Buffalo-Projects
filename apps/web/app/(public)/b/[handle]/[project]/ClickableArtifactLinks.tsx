"use client";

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
    <div className="flex items-center gap-2 flex-wrap">
      {hasGitHub && githubRepoUrl && (
        <a
          href={githubRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackClick({
              type: "github",
              handle,
              projectId,
              projectTitle,
              targetUrl: githubRepoUrl,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-badge border border-border bg-background px-3 py-1 text-xs text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
        >
          <span className="font-mono text-[10px]">GH</span>
          GitHub
        </a>
      )}
      {hasUrl && projectUrl && (
        <a
          href={projectUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackClick({
              type: "demo",
              handle,
              projectId,
              projectTitle,
              targetUrl: projectUrl,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-badge border border-border bg-muted/45 px-3 py-1 text-xs text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
        >
          Try it ↗
        </a>
      )}
      {supportingArtifacts.map((url, index) => (
        <a
          key={`${url}-${index}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackClick({
              type: "supporting",
              handle,
              projectId,
              projectTitle,
              targetUrl: url,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-badge border border-border bg-background px-3 py-1 text-xs text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
        >
          <span className="font-mono text-[10px]">EV</span>
          {artifactLabel(url)}
        </a>
      ))}
    </div>
  );
}
