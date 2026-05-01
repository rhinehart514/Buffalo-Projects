import { NextResponse } from "next/server";

import { resolvePrivacy } from "@/lib/privacy";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilderByHandle } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ handle: string }>;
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
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "20"), 50);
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

  let query = adminDb
    .collection("builders")
    .doc(builder.uid)
    .collection("milestones")
    .where("publishedAt", "!=", null)
    .orderBy("publishedAt", "desc")
    .limit(limit + 1);

  if (projectId) {
    query = adminDb
      .collection("builders")
      .doc(builder.uid)
      .collection("milestones")
      .where("projectId", "==", projectId)
      .where("publishedAt", "!=", null)
      .orderBy("publishedAt", "desc")
      .limit(limit + 1);
  }

  if (cursor) {
    const cursorDate = new Date(cursor);
    query = query.startAfter(cursorDate);
  }

  const snap = await query.get();
  const milestones = snap.docs.slice(0, limit).map((d) => {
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

  const hasMore = snap.docs.length > limit;
  const nextCursor = hasMore
    ? (milestones[milestones.length - 1]?.publishedAt ?? null)
    : null;

  return NextResponse.json({
    milestones,
    nextCursor,
  });
}
