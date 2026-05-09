import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ViewTracker } from "../ViewTracker";

import { ProjectPage } from "./ProjectPage";

import {
  getBuilderByHandle,
  getProjectById,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { getWorkEntries } from "@/services/workEntryService";
import type { GitHubStats } from "@/types/accelerator";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string; project: string }>;
  searchParams: Promise<{ token?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { handle, project: projectId } = await params;
  const { token } = await searchParams;

  const builder = await getBuilderByHandle(handle, { includePrivate: true });
  if (!builder) {
    return { title: "Project Not Found — Buffalo Projects" };
  }

  const project = await getProjectById(builder.uid, projectId);
  if (!project) {
    return { title: "Project Not Found — Buffalo Projects" };
  }

  const hasProjectToken = Boolean(token && project.shareToken === token);
  if (project.privacy !== "public" && !hasProjectToken) {
    return { title: "Project Not Found — Buffalo Projects" };
  }

  const title = `${project.title} — ${builder.name} — Buffalo Projects`;
  const description =
    project.description || `${builder.name}'s project on Buffalo Projects`;

  const siteUrl = getSiteUrl();
  const projectPath = project.slug || project.id;

  const ogImage = `${siteUrl}/api/og/project/${handle}/${projectPath}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [ogImage],
      url: `${siteUrl}/b/${handle}/${projectPath}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
    alternates: {
      canonical: `${siteUrl}/b/${handle}/${projectPath}`,
    },
  };
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: Props) {
  const { handle, project: projectId } = await params;
  const { token } = await searchParams;

  const builder = await getBuilderByHandle(handle, { includePrivate: true });
  if (!builder) {
    notFound();
  }

  const project = await getProjectById(builder.uid, projectId);
  if (!project) {
    notFound();
  }

  const hasProjectToken = Boolean(token && project.shareToken === token);
  if (project.privacy !== "public" && !hasProjectToken) {
    notFound();
  }

  let vouches: Awaited<ReturnType<typeof getVouchesForBuilder>> = [];
  let workEntries: Awaited<ReturnType<typeof getWorkEntries>> = [];

  try {
    [vouches, workEntries] = await Promise.all([
      getVouchesForBuilder(builder.uid),
      getWorkEntries(builder.uid, {
        publicOnly: true,
        projectId: project.id,
        limit: 30,
      }),
    ]);
  } catch (_err) {
    // Firestore indexes may not be ready — degrade gracefully
  }

  // Extract GitHub activity for this project's repo if connected
  let projectGitHubActivity: {
    commits: GitHubStats["recentCommits"];
    releases: GitHubStats["releases"];
    language: string | null;
  } | null = null;

  if (project.githubRepoUrl && builder.githubStats) {
    // Parse repo name from URL (e.g., "https://github.com/user/repo" -> "repo")
    const repoMatch = project.githubRepoUrl.match(
      /github\.com\/[^/]+\/([^/]+)/i,
    );
    const repoName = repoMatch?.[1]?.replace(/\.git$/, "");

    if (repoName) {
      // Filter commits and releases for this repo
      const commits =
        builder.githubStats.recentCommits?.filter(
          (c) => c.repo.toLowerCase() === repoName.toLowerCase(),
        ) ?? [];
      const releases =
        builder.githubStats.releases?.filter(
          (r) => r.repo.toLowerCase() === repoName.toLowerCase(),
        ) ?? [];

      // Find language from top repos
      const matchedRepo = builder.githubStats.topRepos?.find(
        (r) => r.name.toLowerCase() === repoName.toLowerCase(),
      );

      projectGitHubActivity = {
        commits,
        releases,
        language: matchedRepo?.language ?? null,
      };
    }
  }

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: project.title,
    description: project.description,
    url: project.projectUrl,
    author: {
      "@type": "Person",
      name: builder.name,
      url: `${siteUrl}/b/${handle}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProjectPage
        builder={builder}
        project={project}
        vouches={vouches}
        workEntries={workEntries}
        handle={handle}
        gitHubActivity={projectGitHubActivity}
      />
      <ViewTracker handle={handle} projectId={project.id} />
    </>
  );
}
