import { NextResponse } from "next/server";

import { resolvePrivacy } from "@/lib/privacy";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilderByHandle,
  getBuilderProjects,
} from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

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
  projectId: unknown,
  visibleProjectIds: Set<string>,
) {
  return typeof projectId !== "string" || visibleProjectIds.has(projectId);
}

export async function GET(request: Request, { params }: Params) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const { handle } = await params;
  const url = new URL(request.url);
  const shareToken = url.searchParams.get("token") ?? undefined;
  const projectId = url.searchParams.get("projectId") ?? undefined;
  const requestedLimit = Number.parseInt(
    url.searchParams.get("limit") ?? "20",
    10,
  );
  const limit = Number.isNaN(requestedLimit)
    ? 20
    : Math.min(Math.max(requestedLimit, 1), 50);
  const cursor = url.searchParams.get("cursor") ?? undefined;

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

  const projects = await getBuilderProjects(builder.uid);
  const visibleProjectIds = new Set(
    projects
      .filter((project) => isProjectVisible(project, shareToken))
      .map((project) => project.id),
  );

  if (projectId && !visibleProjectIds.has(projectId)) {
    return NextResponse.json({
      milestones: [],
      nextCursor: null,
    });
  }

  const queryLimit = projectId ? limit + 1 : Math.min(limit * 4 + 1, 200);
  let query = adminDb
    .collection("builders")
    .doc(builder.uid)
    .collection("milestones")
    .where("publishedAt", "!=", null)
    .orderBy("publishedAt", "desc")
    .limit(queryLimit);

  if (projectId) {
    query = adminDb
      .collection("builders")
      .doc(builder.uid)
      .collection("milestones")
      .where("projectId", "==", projectId)
      .where("publishedAt", "!=", null)
      .orderBy("publishedAt", "desc")
      .limit(queryLimit);
  }

  if (cursor) {
    const cursorDate = new Date(cursor);
    query = query.startAfter(cursorDate);
  }

  const snap = await query.get();
  const visibleDocs = snap.docs.filter((doc) =>
    hasVisibleProjectScope(doc.data()["projectId"], visibleProjectIds),
  );
  const milestones = visibleDocs.slice(0, limit).map((d) => {
    const data = d.data() as Record<string, unknown>;
    const publishedAtField = data["publishedAt"] as
      | { toDate?: () => Date }
      | undefined;
    const createdAtField = data["createdAt"] as
      | { toDate?: () => Date }
      | undefined;
    return {
      id: d.id,
      projectId: data["projectId"] ?? null,
      shipped: data["shipped"] ?? "",
      learned: data["learned"] ?? "",
      next: data["next"] ?? "",
      evidenceLinks: data["evidenceLinks"] ?? [],
      photoUrls: data["photoUrls"] ?? [],
      source: data["source"] ?? "manual",
      metric: data["metric"] ?? null,
      publishedAt: publishedAtField?.toDate?.()?.toISOString() ?? null,
      createdAt: createdAtField?.toDate?.()?.toISOString() ?? null,
    };
  });

  const hasMore = visibleDocs.length > limit;
  const nextCursor = hasMore
    ? (milestones[milestones.length - 1]?.publishedAt ?? null)
    : null;

  return NextResponse.json({
    milestones,
    nextCursor,
  });
}
