import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { serializeJsonLd, personJsonLd, projectWorkJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { BuilderView } from "@/profile/public/record/BuilderView";
import { OwnerSwitch } from "@/profile/public/record/OwnerSwitch";
import { ProjectView } from "@/profile/public/record/ProjectView";
import {
  readBuilderPage,
  readProjectPage,
  type BuilderPage,
  type BuilderMoved,
  type ProjectPage,
} from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";
import { getSiteUrl } from "@/utils/env";

/*
 * The two pages a builder has: /b/{handle} and /b/{handle}/{project}. The
 * server renders what a visitor may see (public projects, published lines);
 * the owner's view, with its controls, is read for them in the browser by
 * OwnerSwitch. A page nobody may see is a real 404.
 */

export interface BuilderPageReads {
  readonly builder: (
    handle: string,
  ) => Promise<BuilderPage | BuilderMoved | null>;
  readonly project: (
    handle: string,
    projectId: string,
  ) => Promise<ProjectPage | null>;
}

const READS: BuilderPageReads = {
  builder: (handle) => readBuilderPage(adminDb, handle, null),
  project: (handle, projectId) =>
    readProjectPage(adminDb, handle, projectId, null),
};

const NOT_FOUND_METADATA = {
  title: "Page not found",
  robots: { index: false, follow: false },
} satisfies Metadata;

interface BuilderProps {
  params: Promise<{ handle: string }>;
}

interface ProjectProps {
  params: Promise<{ handle: string; project: string }>;
}

function decoded(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function createBuilderPages(reads: BuilderPageReads = READS) {
  const builder = cache((handle: string) => reads.builder(handle));
  const project = cache((handle: string, projectId: string) =>
    reads.project(handle, projectId),
  );

  async function builderMetadata({ params }: BuilderProps): Promise<Metadata> {
    const handle = decoded((await params).handle);
    const page = await builder(handle);
    if (!page || "movedTo" in page) {
      return NOT_FOUND_METADATA;
    }
    const siteUrl = getSiteUrl();
    const name = page.builder.name;
    const url = `${siteUrl}${page.builder.path}`;
    const description = metaDescription(
      page.builder.bio ?? `${name}’s projects, each line from its source.`,
    );
    const image = `${siteUrl}/api/og/builder/${encodeURIComponent(page.builder.handle)}`;
    return publicPageMetadata({
      title: name,
      description,
      alternates: {
        canonical: url,
        types: { "application/json": `${url}/json` },
      },
      openGraph: { title: name, description, url, images: [image] },
      twitter: {
        card: "summary_large_image",
        title: name,
        description,
        images: [image],
      },
    });
  }

  async function BuilderRoute({ params }: BuilderProps) {
    const handle = decoded((await params).handle);
    const page = await builder(handle);
    if (page && "movedTo" in page) {
      permanentRedirect(`/b/${encodeURIComponent(page.movedTo)}`);
    }
    if (!page) {
      notFound();
    }
    const siteUrl = getSiteUrl();
    const url = `${siteUrl}${page.builder.path}`;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url,
      mainEntity: personJsonLd({
        url,
        name: page.builder.name,
        description: page.builder.bio,
        image: page.builder.avatarUrl,
        sameAs: [
          page.builder.links.website,
          page.builder.links.github,
          page.builder.links.linkedin,
          page.builder.links.twitter,
        ],
      }),
    };
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <OwnerSwitch
          handle={page.builder.handle}
          publicOpen={publicProfilesOpen()}
        >
          <BuilderView page={page} />
        </OwnerSwitch>
      </>
    );
  }

  async function projectMetadata({ params }: ProjectProps): Promise<Metadata> {
    const { handle, project: projectId } = await params;
    const page = await project(decoded(handle), decoded(projectId));
    if (!page) {
      return NOT_FOUND_METADATA;
    }
    const siteUrl = getSiteUrl();
    const url = `${siteUrl}${page.project.path}`;
    const title = `${page.project.name} · ${page.builder.name}`;
    const description = metaDescription(
      page.project.description ||
        `${page.builder.name}’s project, each line from its source.`,
    );
    const image = `${siteUrl}/api/og/project/${encodeURIComponent(page.builder.handle)}/${encodeURIComponent(page.project.id)}`;
    return publicPageMetadata({
      title,
      description,
      alternates: { canonical: url },
      openGraph: { title, description, url, images: [image] },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [image],
      },
    });
  }

  async function ProjectRoute({ params }: ProjectProps) {
    const { handle, project: projectId } = await params;
    const page = await project(decoded(handle), decoded(projectId));
    if (!page) {
      notFound();
    }
    const siteUrl = getSiteUrl();
    const repo = page.project.sources.find((source) => source.kind === "repo");
    const jsonLd = {
      "@context": "https://schema.org",
      ...projectWorkJsonLd({
        url: `${siteUrl}${page.project.path}`,
        name: page.project.name,
        description: page.project.description || null,
        image: page.project.picture,
        codeRepository: repo?.url ?? null,
        dateModified: page.project.lastSourcedAt,
        creatorUrl: `${siteUrl}${page.builder.path}`,
        creatorName: page.builder.name,
      }),
    };
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <OwnerSwitch
          handle={page.builder.handle}
          projectId={page.project.id}
          publicOpen={publicProfilesOpen()}
        >
          <ProjectView page={page} />
        </OwnerSwitch>
      </>
    );
  }

  return { builderMetadata, BuilderRoute, projectMetadata, ProjectRoute };
}
