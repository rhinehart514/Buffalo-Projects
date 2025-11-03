import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { PublicProjectDetailScreen } from "./PublicProjectDetailScreen";

import { firebaseDatabase } from "@/services/firebaseDatabase";
import { getSiteUrl } from "@/utils/env";

interface ProjectDetailPageProps {
  params: { slug: string };
}

const fetchWorkspaceBySlug = cache(async (slug: string) => {
  return firebaseDatabase.getPublicWorkspaceBySlug(slug);
});

export async function generateMetadata({
  params,
}: ProjectDetailPageProps): Promise<Metadata> {
  const baseUrl = getSiteUrl();
  const workspace = await fetchWorkspaceBySlug(params.slug);

  if (!workspace) {
    return {
      title: "Project not found • Buffalo Projects",
      description: "This public workspace could not be found.",
      alternates: {
        canonical: `${baseUrl}/p/${params.slug}`,
      },
    };
  }

  const projectTitle = workspace.projectName || "Project";
  const description =
    workspace.description ||
    workspace.projectDescription ||
    "Discover Buffalo’s builders in public. Publish your build log and connect with mentors.";
  const slug = workspace.slug ?? params.slug;
  const projectUrl = `${baseUrl}/p/${slug}`;
  const ogImageUrl = `${baseUrl}/api/og/${slug}`;

  return {
    title: `${projectTitle} • Buffalo Projects`,
    description,
    alternates: {
      canonical: projectUrl,
    },
    openGraph: {
      title: `${projectTitle} • Buffalo Projects`,
      description,
      url: projectUrl,
      siteName: "Buffalo Projects",
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${projectTitle} – Buffalo Projects`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${projectTitle} • Buffalo Projects`,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const workspace = await fetchWorkspaceBySlug(params.slug);

  if (!workspace) {
    notFound();
  }

  return <PublicProjectDetailScreen workspace={workspace} />;
}
