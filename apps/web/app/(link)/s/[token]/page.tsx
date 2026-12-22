import type { Metadata } from "next";
import { cache } from "react";

import { LinkOff } from "./LinkOff";

import { NoteView } from "@/profile/public/record/NoteView";
import {
  ProjectView,
  type SharedProject,
} from "@/profile/public/record/ProjectView";
import {
  readSharedProject,
  type ProjectPage,
} from "@/projectRecord/publicRead";
import {
  noteForShareLink,
  projectForShareLink,
} from "@/projectRecord/shareLinks";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** One read of the link per request, shared by the title and the page. */
const linkOf = cache((token: string) => projectForShareLink(adminDb, token));
/** A link that opens one shared note (12/18), never its project. */
const noteOf = cache((token: string) => noteForShareLink(adminDb, token));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  return {
    // Someone was sent this link; it is never listed, indexed or followed.
    title:
      (await linkOf(token)) || (await noteOf(token))
        ? "Sent to you"
        : "Link turned off",
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
  };
}

/**
 * Only the project's own evidence crosses to the browser. The owner's name,
 * handle, contact and page address stay here, so nothing in the page or its
 * payload says who anyone is.
 */
function sharedProject({ project }: ProjectPage): SharedProject {
  return {
    name: project.name,
    description: project.description,
    stage: project.stage,
    picture: project.picture,
    lastSourcedAt: project.lastSourcedAt,
    sources: project.sources,
    facts: project.facts,
    lines: project.lines.filter((line) => line.published),
    unconfirmed: project.unconfirmed ?? false,
  };
}

/** One project, or one note about it, read-only, opened from the link its owner sent. No account. */
export default async function SharedProjectPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const link = await linkOf(token);
  if (!link) {
    const note = await noteOf(token);
    if (note) {
      return <NoteView note={note} />;
    }
  }
  const page = link ? await readSharedProject(adminDb, link) : null;
  if (!page) {
    return <LinkOff />;
  }
  return <ProjectView project={sharedProject(page)} link={token} />;
}
