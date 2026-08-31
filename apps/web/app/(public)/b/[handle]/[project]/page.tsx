import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import {
  toPublicClientBuilder,
  toPublicClientGithubActivity,
  toPublicClientProject,
  toPublicClientVouches,
  toPublicClientWorkEntries,
} from "../components/builderPageHelpers";

import { ProjectPage } from "./ProjectPage";

import { resolvePrivacy } from "@/lib/privacy";
import { hasActiveProjectShareToken } from "@/projects/visibility";
import {
  getBuilderByHandle,
  getProjectById,
  getVouchesForBuilder,
} from "@/services/domainService";
import { getWorkEntries } from "@/services/workEntryService";
import type { GitHubStats, ProjectPrivacy } from "@/types/domain";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string; project: string }>;
  searchParams: Promise<{ token?: string }>;
}

type PublicBuilder = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;
type PublicProject = NonNullable<Awaited<ReturnType<typeof getProjectById>>>;

const getCachedProjectPageData = cache(
  async (handle: string, projectId: string) => {
    const builder = await getBuilderByHandle(handle, { includePrivate: true });
    if (!builder) {
      return null;
    }
    const project = await getProjectById(builder.uid, projectId);
    return project ? { builder, project } : null;
  },
);

function profilePrivacyOf(builder: PublicBuilder): ProjectPrivacy {
  return resolvePrivacy(
    builder.privacy,
    (builder as unknown as { profilePublic?: boolean }).profilePublic,
  );
}

function hasProfileToken(builder: PublicBuilder, token?: string) {
  return Boolean(
    token && builder.privacy === "link" && builder.shareToken === token,
  );
}

function hasProjectToken(project: PublicProject, token?: string) {
  return hasActiveProjectShareToken(project, token);
}

function canViewProjectPage({
  builder,
  project,
  token,
}: {
  builder: PublicBuilder;
  project: PublicProject;
  token?: string;
}) {
  const profilePrivacy = profilePrivacyOf(builder);
  const projectIsPublic = project.privacy === "public";
  const projectTokenMatches = hasProjectToken(project, token);

  if (profilePrivacy === "public") {
    return projectIsPublic || projectTokenMatches;
  }

  if (profilePrivacy === "link") {
    return (
      (hasProfileToken(builder, token) && projectIsPublic) ||
      projectTokenMatches
    );
  }

  return projectTokenMatches;
}

function routeTokenForProject({
  builder,
  project,
  token,
}: {
  builder: PublicBuilder;
  project: PublicProject;
  token?: string;
}) {
  if (hasProfileToken(builder, token) || hasProjectToken(project, token)) {
    return token;
  }
  return undefined;
}

function builderProfileHref(
  builder: PublicBuilder,
  handle: string,
  token?: string,
) {
  const profilePrivacy = profilePrivacyOf(builder);
  if (profilePrivacy === "public") {
    return `/b/${handle}`;
  }
  const profileToken = hasProfileToken(builder, token) ? token : undefined;
  if (profileToken) {
    return `/b/${handle}?token=${encodeURIComponent(profileToken)}`;
  }
  return null;
}

function projectUrl(
  siteUrl: string,
  handle: string,
  projectPath: string,
  token?: string,
) {
  return `${siteUrl}/b/${handle}/${projectPath}${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;
}

function projectOgImageUrl(
  siteUrl: string,
  handle: string,
  projectPath: string,
  token?: string,
) {
  return `${siteUrl}/api/og/project/${handle}/${projectPath}${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { handle, project: projectId } = await params;
  const { token } = await searchParams;

  const data = await getCachedProjectPageData(handle, projectId);
  if (!data) {
    return { title: "Project Not Found — Buffalo Projects" };
  }
  const { builder, project } = data;

  if (!canViewProjectPage({ builder, project, token })) {
    return { title: "Project Not Found — Buffalo Projects" };
  }

  const title = `${project.title} — ${builder.name} — Buffalo Projects`;
  const description =
    project.description || `${builder.name}'s project on Buffalo Projects`;

  const siteUrl = getSiteUrl();
  const projectPath = project.slug || project.id;
  const routeToken = routeTokenForProject({ builder, project, token });
  const pageUrl = projectUrl(siteUrl, handle, projectPath, routeToken);
  const ogImage = projectOgImageUrl(siteUrl, handle, projectPath, routeToken);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [ogImage],
      url: pageUrl,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
    alternates: {
      canonical: pageUrl,
    },
  };
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: Props) {
  const { handle, project: projectId } = await params;
  const { token } = await searchParams;

  const data = await getCachedProjectPageData(handle, projectId);
  if (!data) {
    notFound();
  }
  const { builder, project } = data;

  if (!canViewProjectPage({ builder, project, token })) {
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
  const projectPath = project.slug || project.id;
  const routeToken = routeTokenForProject({ builder, project, token });
  const profileHref = builderProfileHref(builder, handle, token);
  const authorProfileUrl = profileHref ? `${siteUrl}${profileHref}` : undefined;
  const clientBuilder = toPublicClientBuilder(builder, {
    githubStats: undefined,
  });
  const clientProject = toPublicClientProject(project);
  const clientVouches = toPublicClientVouches(vouches);
  const clientWorkEntries = toPublicClientWorkEntries(workEntries);
  const clientGitHubActivity = toPublicClientGithubActivity(
    projectGitHubActivity,
  );
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: project.title,
    description: project.description,
    url:
      project.projectUrl ??
      projectUrl(siteUrl, handle, projectPath, routeToken),
    author: {
      "@type": "Person",
      name: builder.name,
      ...(authorProfileUrl ? { url: authorProfileUrl } : {}),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProjectPage
        builder={clientBuilder}
        project={clientProject}
        vouches={clientVouches}
        workEntries={clientWorkEntries}
        handle={handle}
        builderHref={profileHref}
        gitHubActivity={clientGitHubActivity}
      />
    </>
  );
}
