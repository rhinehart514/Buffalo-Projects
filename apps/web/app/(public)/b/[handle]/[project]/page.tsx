import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { ProjectPage } from "./ProjectPage";

import { resolvePublicProjectRecord } from "@/composition/publicBuilderReads";
import { serializeJsonLd } from "@/lib/jsonLd";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import { listProjectCreditsForHandle } from "@/projectEngagements/service";
import { resolveRetiredHandle } from "@/services/domainService";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string; project: string }>;
  searchParams: Promise<{ token?: string }>;
}

const getCachedProjectPageData = cache(
  (
    handle: string,
    projectRef: string,
    token: string | undefined,
    mode: "identity" | "full",
  ) =>
    resolvePublicProjectRecord({
      handle,
      projectRef,
      ...(token ? { token } : {}),
      mode,
    }),
);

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

  const result = await getCachedProjectPageData(
    handle,
    projectId,
    token,
    "identity",
  );
  if (result.status !== "found") {
    return { title: "Project Not Found" };
  }
  const { builder, project, projectPath, routeToken, cacheScope } =
    result.value;

  const title = `${project.title} — ${builder.name}`;
  const description =
    project.description || `${builder.name}'s project on Buffalo Projects`;

  const siteUrl = getSiteUrl();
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
    ...(cacheScope === "private"
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: Props) {
  const { handle, project: projectId } = await params;
  const { token } = await searchParams;

  const result = await getCachedProjectPageData(
    handle,
    projectId,
    token,
    "full",
  );
  if (result.status === "not-found") {
    // A handle its owner changed keeps pointing at that owner's Project.
    const currentHandle = await resolveRetiredHandle(
      handle,
      token ? { shareToken: token } : undefined,
    );
    if (currentHandle) {
      redirect(
        `/b/${encodeURIComponent(currentHandle)}/${encodeURIComponent(projectId)}${
          token ? `?token=${encodeURIComponent(token)}` : ""
        }`,
      );
    }
    notFound();
  }
  if (result.status === "unavailable") {
    throw new Error("Public Project record is temporarily unavailable");
  }
  const {
    builder,
    project,
    vouches,
    workEntries,
    gitHubActivity,
    builderHref,
    projectPath,
    routeToken,
  } = result.value;

  // Only public Projects carry Organization credit; link-only pages show none.
  let credits: PublicEngagementCredit[] = [];
  if (project.privacy === "public") {
    try {
      credits = await listProjectCreditsForHandle(handle, project.id);
    } catch (error) {
      // Credits are additive; the Project page renders without them.
      console.error("[projects] organization credits unavailable", error);
    }
  }
  const siteUrl = getSiteUrl();
  const authorProfileUrl = builderHref ? `${siteUrl}${builderHref}` : undefined;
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
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ProjectPage
        builder={builder}
        project={project}
        credits={credits}
        vouches={[...vouches]}
        workEntries={[...workEntries]}
        handle={handle}
        builderHref={builderHref}
        gitHubActivity={gitHubActivity}
      />
    </>
  );
}
