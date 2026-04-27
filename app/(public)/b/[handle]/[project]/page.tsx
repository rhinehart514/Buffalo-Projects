import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProjectPage } from "./ProjectPage";

import {
  getBuilderByHandle,
  getProjectById,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { getWorkEntries } from "@/services/workEntryService";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string; project: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle, project: projectId } = await params;

  const builder = await getBuilderByHandle(handle, { includePrivate: true });
  if (!builder) {
    return { title: "Project Not Found — Buffalo Projects" };
  }

  const project = await getProjectById(builder.uid, projectId);
  if (!project) {
    return { title: "Project Not Found — Buffalo Projects" };
  }

  const title = `${project.title} — ${builder.name} — Buffalo Projects`;
  const description =
    project.description || `${builder.name}'s project on Buffalo Projects`;

  const siteUrl = getSiteUrl();

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
      url: `${siteUrl}/b/${handle}/${projectId}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
    alternates: {
      canonical: `${siteUrl}/b/${handle}/${projectId}`,
    },
  };
}

export default async function ProjectDetailPage({ params }: Props) {
  const { handle, project: projectId } = await params;

  const builder = await getBuilderByHandle(handle, { includePrivate: true });
  if (!builder) {
    notFound();
  }

  const project = await getProjectById(builder.uid, projectId);
  if (!project) {
    notFound();
  }

  // Only render public or link-shared projects
  if (project.privacy === "private" || project.privacy === "encrypted") {
    notFound();
  }

  let vouches: Awaited<ReturnType<typeof getVouchesForBuilder>> = [];
  let workEntries: Awaited<ReturnType<typeof getWorkEntries>> = [];

  try {
    [vouches, workEntries] = await Promise.all([
      getVouchesForBuilder(builder.uid),
      getWorkEntries(builder.uid, {
        publicOnly: true,
        projectId,
        limit: 30,
      }),
    ]);
  } catch (_err) {
    // Firestore indexes may not be ready — degrade gracefully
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
      />
    </>
  );
}
