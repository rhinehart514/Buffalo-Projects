import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { ProjectPage } from "./ProjectPage";

import { resolveRetiredHandle } from "@/builders/service";
import { resolvePublicProjectRecord } from "@/composition/publicBuilderReads";
import { serializeJsonLd } from "@/lib/jsonLd";
import { projectUrl } from "@/profile/public/sharing";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import { listProjectCreditsForHandle } from "@/projectEngagements/service";
import { getSiteUrl } from "@/utils/env";

/** One read per request, shared by the page and its metadata. */
export const readProjectPage = cache(
  (
    handle: string,
    projectRef: string,
    token: string | undefined,
    mode: "identity" | "full",
  ) =>
    resolvePublicProjectRecord({
      handle,
      projectRef,
      token,
      mode,
    }),
);

/**
 * A project's page as its route draws it: at its own address, or at one of
 * its asks' addresses with that ask leading. Both are the same page.
 */
export async function ProjectPageRoute({
  handle,
  projectRef,
  token,
  focusAskId,
}: {
  handle: string;
  projectRef: string;
  token?: string | undefined;
  focusAskId?: string;
}) {
  const result = await readProjectPage(handle, projectRef, token, "full");
  if (result.status === "not-found") {
    // A handle its owner changed keeps pointing at that owner's Project.
    const currentHandle = await resolveRetiredHandle(
      handle,
      token ? { shareToken: token } : undefined,
    );
    if (currentHandle && !focusAskId) {
      redirect(
        `/b/${encodeURIComponent(currentHandle)}/${encodeURIComponent(projectRef)}${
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

  // Only public Projects carry credit; link-only pages show none.
  let credits: PublicEngagementCredit[] = [];
  if (project.privacy === "public") {
    try {
      credits = await listProjectCreditsForHandle(handle, project.id);
    } catch (error) {
      // Credits are additive; the Project page renders without them.
      console.error("[projects] credits unavailable", error);
    }
  }
  const siteUrl = getSiteUrl();
  const authorProfileUrl = builderHref ? `${siteUrl}${builderHref}` : undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.description,
    url:
      project.projectUrl ??
      projectUrl(siteUrl, handle, projectPath, routeToken),
    author: {
      "@type": "Person",
      name: builder.name,
      // Undefined drops out when serialized: no link when there is no page.
      url: authorProfileUrl,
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
        focusAskId={focusAskId}
      />
    </>
  );
}
