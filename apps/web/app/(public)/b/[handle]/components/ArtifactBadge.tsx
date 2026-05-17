import { Globe, Github, FileText } from "lucide-react";

import type { Project } from "@/types/accelerator";

/**
 * Infers the primary artifact type for a project and renders a compact badge.
 * Priority: github > url > text
 */
function getArtifactType(project: Project): "github" | "url" | "text" {
  if (project.githubRepoUrl) {
    return "github";
  }
  if (project.projectUrl) {
    return "url";
  }
  return "text";
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

interface Props {
  project: Project;
  /** If true, shows the URL/domain alongside the icon */
  showLabel?: boolean;
}

export function ArtifactBadge({ project, showLabel = false }: Props) {
  const type = getArtifactType(project);

  if (type === "github") {
    const repoName =
      project.githubRepoUrl
        ?.replace("https://github.com/", "")
        .split("/")
        .slice(1)
        .join("/") || "repo";

    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-mono text-foreground/50">
        <Github size={10} strokeWidth={1.5} />
        {showLabel && (
          <span className="truncate max-w-[120px]">{repoName}</span>
        )}
        {!showLabel && <span>github</span>}
      </span>
    );
  }

  if (type === "url") {
    const domain = project.projectUrl ? getDomain(project.projectUrl) : "url";
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-mono text-foreground/50">
        <Globe size={10} strokeWidth={1.5} />
        {showLabel && <span className="truncate max-w-[120px]">{domain}</span>}
        {!showLabel && <span>url</span>}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-mono text-foreground/50">
      <FileText size={10} strokeWidth={1.5} />
      {!showLabel && <span>text</span>}
    </span>
  );
}
