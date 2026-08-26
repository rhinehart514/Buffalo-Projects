import { NextResponse } from "next/server";

import { resolvePrivacy } from "@/lib/privacy";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
  isProjectVisibleOnBuilderPage,
} from "@/services/domainService";

interface Params {
  params: Promise<{ handle: string }>;
}

function isProjectVisible(
  project: Awaited<ReturnType<typeof getBuilderProjects>>[number],
  token?: string,
) {
  if (project.privacy === "public") {
    return true;
  }
  return Boolean(token && project.shareToken === token);
}

function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

export async function GET(request: Request, { params }: Params) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const { handle } = await params;
  const url = new URL(request.url);
  const shareToken = url.searchParams.get("token") ?? undefined;

  const builder = await getBuilderByHandle(handle, { shareToken });
  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  const privacy = resolvePrivacy(
    builder.privacy,
    (builder as unknown as { profilePublic?: boolean }).profilePublic,
  );
  if (privacy === "private") {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  if (privacy === "link" && !shareToken) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  const [projects, vouches] = await Promise.all([
    getBuilderProjects(builder.uid),
    getVouchesForBuilder(builder.uid),
  ]);
  const visibleProjectIds = new Set(
    projects
      .filter((project) => isProjectVisible(project, shareToken))
      .filter(
        (project) => isProjectVisibleOnBuilderPage(project, builder.uid),
      )
      .map((project) => project.id),
  );

  const publicVouches = vouches
    .filter((vouch) =>
      hasVisibleProjectScope(vouch.projectId, visibleProjectIds),
    )
    .map((v) => ({
      id: v.id,
      authorName: v.authorName,
      authorRole: v.authorRole,
      text: v.text,
      completedAt:
        v.completedAt instanceof Date
          ? v.completedAt.toISOString()
          : v.completedAt,
    }));

  return NextResponse.json({ vouches: publicVouches });
}
