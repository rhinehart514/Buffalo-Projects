import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { toIsoDate } from "@/lib/toIsoDate";
import {
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import { isProjectPubliclyVisible } from "@/projects/visibility";
import { getBuilderByHandle } from "@/services/domainService";
import { getVouchesForBuilder } from "@/services/vouchService";

interface Params {
  params: Promise<{ handle: string }>;
}

function isProjectVisible(
  project: Awaited<ReturnType<typeof getBuilderProjects>>[number],
  token?: string,
) {
  return isProjectPubliclyVisible(project, token);
}

function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

export async function GET(request: Request, { params }: Params) {
  const rateLimit = await enforceApiRateLimit(request);
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  const { handle } = await params;
  const url = new URL(request.url);
  const shareToken = url.searchParams.get("token") ?? undefined;

  if (!publicProfilesOpen()) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }
  const builder = await getBuilderByHandle(handle, { shareToken });
  if (!builder) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  const privacy = resolveBuilderPrivacy(
    builder.privacy,
    (builder as unknown as { profilePublic?: boolean }).profilePublic,
  );
  if (privacy === "private") {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  if (privacy === "link" && !shareToken) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  const [projects, vouches] = await Promise.all([
    getBuilderProjects(builder.uid),
    getVouchesForBuilder(builder.uid),
  ]);
  const visibleProjectIds = new Set(
    projects
      .filter((project) => isProjectVisible(project, shareToken))
      .filter((project) => isProjectVisibleOnBuilderPage(project, builder.uid))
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
      completedAt: toIsoDate(v.completedAt),
    }));

  return jsonResponse({ vouches: publicVouches });
}
