import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import {
  createMilestone,
  getMilestones,
  getMilestonesByProject,
  updateMilestone,
} from "@/services/milestoneService";
import type { Week } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const MAX_FIELD_LENGTH = 5000;
const MAX_EVIDENCE_LINKS = 10;
const MAX_PHOTOS = 5;

function sanitizeUrls(urls: unknown[], max: number): string[] {
  const result: string[] = [];
  if (!Array.isArray(urls)) {
    return result;
  }
  for (const raw of urls.slice(0, max)) {
    if (typeof raw !== "string") {
      continue;
    }
    try {
      const url = new URL(raw);
      if (url.protocol === "http:" || url.protocol === "https:") {
        result.push(url.href);
      }
    } catch {
      // Skip invalid URLs
    }
  }
  return result;
}

function validateFields(body: {
  shipped?: string;
  learned?: string;
  next?: string;
  evidenceLinks?: unknown[];
  photos?: unknown[];
}): {
  error?: string;
  shipped: string;
  learned: string;
  next: string;
  links: string[];
  photos: string[];
} {
  const { shipped, learned, next, evidenceLinks, photos } = body;

  if (!shipped || !learned || !next) {
    return {
      error: "shipped, learned, and next are required",
      shipped: "",
      learned: "",
      next: "",
      links: [],
      photos: [],
    };
  }

  if (
    shipped.length > MAX_FIELD_LENGTH ||
    learned.length > MAX_FIELD_LENGTH ||
    next.length > MAX_FIELD_LENGTH
  ) {
    return {
      error: "Fields cannot exceed 5000 characters",
      shipped,
      learned,
      next,
      links: [],
      photos: [],
    };
  }

  return {
    shipped,
    learned,
    next,
    links: sanitizeUrls(evidenceLinks ?? [], MAX_EVIDENCE_LINKS),
    photos: sanitizeUrls(photos ?? [], MAX_PHOTOS),
  };
}

// ── GET — list milestones from new subcollection ────────────────────

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId");

    const milestones = projectId
      ? await getMilestonesByProject(decoded.uid, projectId)
      : await getMilestones(decoded.uid);

    return NextResponse.json({ milestones });
  } catch (err) {
    logger.error("Error fetching milestones:", err);
    return NextResponse.json(
      { error: "Failed to fetch milestones" },
      { status: 500 },
    );
  }
}

// ── POST — create milestone in new subcollection ────────────────────

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as {
      shipped?: string;
      learned?: string;
      next?: string;
      evidenceLinks?: unknown[];
      photos?: unknown[];
      projectId?: string;
      week?: number;
    };

    const validated = validateFields(body);
    if (validated.error) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { shipped, learned, next, links, photos } = validated;

    // Cohort builders with a week must follow sequence
    const week = body.week as Week | undefined;
    if (builder.mode === "cohort" && week !== undefined) {
      if (week < 1 || week > 5) {
        return NextResponse.json(
          { error: "week must be between 1 and 5" },
          { status: 400 },
        );
      }
      if (builder.currentWeek !== undefined && week !== builder.currentWeek) {
        return NextResponse.json(
          { error: "Can only submit milestone for your current week" },
          { status: 400 },
        );
      }
    }

    // For cohort builders with a week, advance currentWeek in a transaction
    let newWeek: Week | undefined;
    let completed = false;

    if (builder.mode === "cohort" && week !== undefined) {
      await adminDb.runTransaction(async (tx) => {
        const builderRef = adminDb.collection("builders").doc(decoded.uid);
        const builderSnap = await tx.get(builderRef);
        const currentBuilder = builderSnap.data() as
          | { currentWeek?: Week; mode?: string }
          | undefined;

        if (!currentBuilder) {
          throw new Error("Builder not found in transaction");
        }
        if (
          currentBuilder.mode === "cohort" &&
          currentBuilder.currentWeek !== week
        ) {
          throw new Error("Week mismatch — builder may have already advanced");
        }

        const txWeek = currentBuilder.currentWeek ?? week;
        newWeek = txWeek < 5 ? ((txWeek + 1) as Week) : txWeek;
        completed = week === 5;

        if (currentBuilder.currentWeek && currentBuilder.currentWeek < 5) {
          tx.update(builderRef, {
            currentWeek: newWeek,
            lastActiveAt: FieldValue.serverTimestamp(),
          });
        } else if (completed) {
          tx.update(builderRef, {
            status: "completed",
            lastActiveAt: FieldValue.serverTimestamp(),
          });
        } else {
          tx.update(builderRef, {
            lastActiveAt: FieldValue.serverTimestamp(),
          });
        }
      });
    } else {
      // Solo builders — just update lastActiveAt
      await adminDb
        .collection("builders")
        .doc(decoded.uid)
        .update({ lastActiveAt: FieldValue.serverTimestamp() });
    }

    const milestone = await createMilestone(decoded.uid, {
      shipped,
      learned,
      next,
      projectId: body.projectId,
      evidenceLinks: links,
      photos,
      ...(builder.podId ? { podId: builder.podId } : {}),
      ...(week !== undefined ? { week } : {}),
    });

    return NextResponse.json(
      {
        milestone,
        ...(newWeek !== undefined ? { currentWeek: newWeek } : {}),
        completed,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof Error && err.message.includes("Week mismatch")) {
      return NextResponse.json(
        { error: "You\u2019ve already submitted this week\u2019s milestone." },
        { status: 409 },
      );
    }
    logger.error("Error submitting milestone:", err);
    return NextResponse.json(
      { error: "Failed to submit milestone. Please try again." },
      { status: 500 },
    );
  }
}

// ── PUT — update milestone in new subcollection ─────────────────────

export async function PUT(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      milestoneId?: string;
      shipped?: string;
      learned?: string;
      next?: string;
      evidenceLinks?: unknown[];
      photos?: unknown[];
    };

    if (!body.milestoneId) {
      return NextResponse.json(
        { error: "milestoneId is required" },
        { status: 400 },
      );
    }

    const validated = validateFields(body);
    if (validated.error) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { shipped, learned, next, links, photos } = validated;

    // Verify ownership by reading the doc first
    const docRef = adminDb
      .collection("builders")
      .doc(decoded.uid)
      .collection("milestones")
      .doc(body.milestoneId);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return NextResponse.json(
        { error: "Milestone not found" },
        { status: 404 },
      );
    }

    await updateMilestone(decoded.uid, body.milestoneId, {
      shipped,
      learned,
      next,
      evidenceLinks: links,
      photos,
    });

    // Read back to return updated data
    const updatedSnap = await docRef.get();
    const updatedData = updatedSnap.data() as Record<string, unknown>;
    const updatedAtField = updatedData["updatedAt"] as
      | { toDate?: () => Date }
      | undefined;

    return NextResponse.json({
      milestone: {
        id: body.milestoneId,
        ...updatedData,
        updatedAt:
          updatedAtField?.toDate?.()?.toISOString() ?? new Date().toISOString(),
      },
    });
  } catch (err) {
    logger.error("Error updating milestone:", err);
    return NextResponse.json(
      { error: "Failed to update milestone. Please try again." },
      { status: 500 },
    );
  }
}
