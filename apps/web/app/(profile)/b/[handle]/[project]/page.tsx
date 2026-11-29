import type { Metadata } from "next";

import { publicPageMetadata } from "@/lib/publicPages";
import {
  ProjectPageRoute,
  readProjectPage,
} from "@/profile/public/project/ProjectPageRoute";
import { projectUrl, projectOgImageUrl } from "@/profile/public/sharing";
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

  const result = await readProjectPage(handle, projectId, token, "identity");
  if (result.status !== "found") {
    return publicPageMetadata({ title: "Project Not Found" });
  }
  const { builder, project, projectPath, routeToken, cacheScope } =
    result.value;

  const title = `${project.title} — ${builder.name}`;
  const description =
    project.description || `${builder.name}'s project on Buffalo Projects`;

  const siteUrl = getSiteUrl();
  const pageUrl = projectUrl(siteUrl, handle, projectPath, routeToken);
  const ogImage = projectOgImageUrl(siteUrl, handle, projectPath, routeToken);

  return publicPageMetadata({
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
  });
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: Props) {
  const { handle, project } = await params;
  const { token } = await searchParams;
  return (
    <ProjectPageRoute handle={handle} projectRef={project} token={token} />
  );
}
