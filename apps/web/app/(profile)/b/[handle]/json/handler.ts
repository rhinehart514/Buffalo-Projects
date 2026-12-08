import { NextResponse } from "next/server";

import { personJsonLd, projectWorkJsonLd } from "@/lib/jsonLd";
import { publicPageUrl } from "@/lib/publicPages";
import type {
  BuilderMoved,
  BuilderPage,
  ProjectView,
} from "@/projectRecord/publicRead";

const SCHEMA_VERSION = "2026-12-08";

type RouteParams = { params: Promise<{ handle: string }> };

export interface BuilderJsonDeps {
  readonly read: (
    handle: string,
    viewerUid: string | null,
  ) => Promise<BuilderPage | BuilderMoved | null>;
  /** The signed-in builder asking, when the request carries a token. */
  readonly viewer: (request: Request) => Promise<string | null>;
}

function projectPacket(project: ProjectView) {
  const pageUrl = publicPageUrl(project.path);
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    pageUrl,
    badgeUrl: `${pageUrl}/badge.svg`,
    visibility: project.visibility,
    stage: project.stage,
    picture: project.picture,
    lastSourcedAt: project.lastSourcedAt,
    sources: project.sources,
    facts: project.facts.map((fact) => ({
      name: fact.name,
      value: fact.value,
      unit: fact.unit,
      at: fact.at,
      checkedAt: fact.checkedAt,
      url: fact.url,
      source: fact.source,
      sourced: fact.sourced,
    })),
    lines: project.lines.map((line) => ({
      kind: line.kind,
      title: line.title,
      at: line.at,
      checkedAt: line.checkedAt,
      url: line.url,
      source: line.source,
      sourced: line.sourced,
      ...(line.published ? undefined : { published: false }),
    })),
  };
}

/**
 * A builder's page as data, from the record: the same projects and lines a
 * visitor sees, or, for the owner signed in, everything with `isOwner`.
 */
export function createBuilderJsonHandler(deps: BuilderJsonDeps) {
  return async function GET(request: Request, { params }: RouteParams) {
    const { handle } = await params;
    const viewerUid = request.headers.has("Authorization")
      ? await deps.viewer(request)
      : null;
    const page = await deps.read(handle, viewerUid);
    const privateCache = { "Cache-Control": "private, no-store" };
    if (!page) {
      return NextResponse.json(
        { error: "Builder not found" },
        { status: 404, headers: privateCache },
      );
    }
    if ("movedTo" in page) {
      return NextResponse.redirect(
        publicPageUrl(`/b/${encodeURIComponent(page.movedTo)}/json`),
        308,
      );
    }
    const { builder } = page;
    const profileUrl = publicPageUrl(builder.path);
    const person = personJsonLd({
      url: profileUrl,
      name: builder.name,
      description: builder.bio,
      image: builder.avatarUrl,
      sameAs: [
        builder.links.github,
        builder.links.website,
        builder.links.linkedin,
        builder.links.twitter,
      ],
    });
    const projects = page.projects.map(projectPacket);
    const body = {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      schemaVersion: SCHEMA_VERSION,
      url: profileUrl,
      mainEntity: person,
      hasPart: page.projects.map((project) =>
        projectWorkJsonLd({
          url: publicPageUrl(project.path),
          name: project.name,
          description: project.description,
          image: project.picture,
          codeRepository:
            project.sources.find((source) => source.kind === "repo")?.url ??
            null,
          dateModified: project.lastSourcedAt,
          creatorUrl: profileUrl,
          creatorName: builder.name,
        }),
      ),
      builder: {
        handle: builder.handle,
        name: builder.name,
        bio: builder.bio,
        avatarUrl: builder.avatarUrl,
        links: builder.links,
        contact: builder.contact,
        pageUrl: profileUrl,
        jsonUrl: `${profileUrl}/json`,
      },
      projects,
      ...(page.isOwner ? { isOwner: true } : undefined),
      howToRead:
        "Stage is computed from what a project's sources wrote, never typed. Every fact and line carries the address it came from (url) and when the record read it (checkedAt); sourced means the source itself wrote it. Only projects the builder made public and lines they chose to show appear here.",
      interfaces: {
        mcp: publicPageUrl("/mcp"),
        tools: [
          "get_builder",
          "list_projects",
          "get_project",
          "verify_project",
        ],
        llms: publicPageUrl("/llms.txt"),
      },
    };
    return NextResponse.json(body, {
      headers: page.isOwner
        ? privateCache
        : { "Cache-Control": "public, max-age=300, s-maxage=300" },
    });
  };
}
