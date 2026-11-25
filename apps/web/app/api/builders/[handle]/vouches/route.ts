import { readPublicBuilder } from "@/builders/publicAdmission";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { toIsoDate } from "@/lib/toIsoDate";
import {
  visibleBuilderProjects,
  hasVisibleProjectScope,
} from "@/projects/publicBuilderScope";
import { getBuilderProjects } from "@/projects/repository";
import { getVouchesForBuilder } from "@/vouches/vouchService";

interface Params {
  params: Promise<{ handle: string }>;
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

  const builder = await readPublicBuilder(
    handle,
    shareToken,
    undefined,
    "legacy-api",
  );
  if (!builder) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  const [projects, vouches] = await Promise.all([
    getBuilderProjects(builder.uid),
    getVouchesForBuilder(builder.uid),
  ]);
  const visibleProjectIds = new Set(
    visibleBuilderProjects(builder.uid, projects, shareToken).map(
      (project) => project.id,
    ),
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
      // A typed name, never checked.
      confirmed: false,
    }));

  return jsonResponse({ vouches: publicVouches });
}
