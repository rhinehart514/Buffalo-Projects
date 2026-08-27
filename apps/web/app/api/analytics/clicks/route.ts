import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { CLICK_COUNTER_FIELDS, type ClickType } from "./types";

import { verifyAuth } from "@/lib/auth";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import {
  getBuilderByHandle,
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
} from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { resolveVisibleProjectIds } from "@/services/workEntryService";
import { logger } from "@/utils/logger";

// ── POST /api/analytics/clicks — public, no auth ────────────────────
// Records project source clicks for analytics.

const EMPTY_CLICK_STATS = {
  demoClicks: 0,
  githubClicks: 0,
  supportingClicks: 0,
  contactClicks: 0,
  shareClicks: 0,
  total: 0,
};

const clickPayloadSchema = z.object({
  type: z.enum(["demo", "github", "supporting", "contact", "share"]),
  handle: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .transform((value) => value.toLowerCase()),
  projectId: z.string().trim().min(1).max(200).nullable().optional(),
  channel: z.string().trim().max(60).nullable().optional(),
  projectTitle: z.string().nullable().optional(),
  targetUrl: z.string().nullable().optional(),
});

function privateJson<T>(body: T, status?: number): NextResponse {
  const headers = { "Cache-Control": "private, no-store" };
  if (status === undefined) {
    return NextResponse.json(body, { headers });
  }
  return NextResponse.json(body, { status, headers });
}

export async function POST(request: Request) {
  try {
    const ip = ipIdentifier(request);
    const burst = await enforce("api.analytics-public-min", ip);
    if (burst) {
      return burst;
    }
    const daily = await enforce("api.analytics-public-day", ip);
    if (daily) {
      return daily;
    }

    let submitted: unknown;
    try {
      submitted = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const parsed = clickPayloadSchema.safeParse(submitted);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid click payload" },
        { status: 400 },
      );
    }
    const body = parsed.data;
    const requestedHandle = body.handle;

    // Click analytics is public, but its builder/project attribution is not
    // caller-controlled. Resolve the public builder and project through the
    // same visibility predicates used by public pages before recording any
    // event or incrementing a counter.
    const builder = await getBuilderByHandle(requestedHandle);
    if (!builder) {
      return NextResponse.json(
        { error: "Invalid click target" },
        { status: 400 },
      );
    }

    const handle = builder.handle.trim().toLowerCase();
    let project: Awaited<ReturnType<typeof getBuilderProjects>>[number] | null =
      null;
    if (body.projectId) {
      const projects = await getBuilderProjects(builder.uid);
      const visibleProjectIds = resolveVisibleProjectIds(builder.uid, projects);
      project =
        projects.find(
          (candidate) =>
            candidate.id === body.projectId &&
            visibleProjectIds.has(candidate.id) &&
            isProjectVisibleOnBuilderPage(candidate, builder.uid),
        ) ?? null;
      if (!project) {
        return NextResponse.json(
          { error: "Invalid click target" },
          { status: 400 },
        );
      }
    }

    const canonicalTargetUrl =
      project && body.type === "github"
        ? (project.githubRepoUrl ?? null)
        : project && (body.type === "demo" || body.type === "supporting")
          ? (project.projectUrl ?? null)
          : null;

    const now = new Date();
    const date = now.toISOString().split("T")[0]; // "YYYY-MM-DD"

    // Record individual click event
    await adminDb.collection("proof_clicks").add({
      type: body.type,
      handle,
      projectId: project?.id ?? null,
      channel: body.channel || null,
      projectTitle: project?.title ?? null,
      targetUrl: canonicalTargetUrl,
      date,
      clickedAt: FieldValue.serverTimestamp(),
    });

    // Increment counter on builder doc
    const field = CLICK_COUNTER_FIELDS[body.type];
    await adminDb
      .collection("builders")
      .doc(builder.uid)
      .update({
        [field]: FieldValue.increment(1),
      });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Error recording click:", err);
    return NextResponse.json(
      { error: "Failed to record click" },
      { status: 500 },
    );
  }
}

// ── GET /api/analytics/clicks?handle=xxx — authenticated ────────────
// Returns click stats. Builder can only see their own.

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  try {
    const url = new URL(request.url);
    const handle = url.searchParams.get("handle");

    if (!handle) {
      return privateJson({ error: "handle query parameter is required" }, 400);
    }

    const requestedHandle = handle.trim().toLowerCase();
    const builderDoc = await adminDb
      .collection("builders")
      .doc(decoded.uid)
      .get();

    if (!builderDoc.exists) {
      return privateJson(EMPTY_CLICK_STATS);
    }

    const builderHandle = String(builderDoc.data()?.["handle"] ?? "")
      .trim()
      .toLowerCase();
    if (!builderHandle || builderHandle !== requestedHandle) {
      logger.warn("Returning empty click stats for non-owned handle request", {
        uid: decoded.uid,
        requestedHandle,
      });
      return privateJson(EMPTY_CLICK_STATS);
    }

    // Query all clicks for this handle
    const clicksSnap = await adminDb
      .collection("proof_clicks")
      .where("handle", "==", requestedHandle)
      .get();

    let demoClicks = 0;
    let githubClicks = 0;
    let supportingClicks = 0;
    let contactClicks = 0;
    let shareClicks = 0;

    for (const doc of clicksSnap.docs) {
      // SAFETY: click writes validate type against the finite ClickType union.
      const data = doc.data() as { type: ClickType };
      if (data.type === "demo") {
        demoClicks++;
      } else if (data.type === "github") {
        githubClicks++;
      } else if (data.type === "supporting") {
        supportingClicks++;
      } else if (data.type === "contact") {
        contactClicks++;
      } else if (data.type === "share") {
        shareClicks++;
      }
    }

    return privateJson({
      demoClicks,
      githubClicks,
      supportingClicks,
      contactClicks,
      shareClicks,
      total:
        demoClicks +
        githubClicks +
        supportingClicks +
        contactClicks +
        shareClicks,
    });
  } catch (err) {
    logger.error("Error fetching click stats:", err);
    return privateJson({ error: "Failed to fetch click stats" }, 500);
  }
}
