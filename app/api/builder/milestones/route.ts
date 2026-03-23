import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder, getMilestones } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import type { Week } from "@/types/accelerator";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const milestones = await getMilestones(decoded.uid);
    return NextResponse.json({ milestones });
  } catch (err) {
    console.error("Error fetching milestones:", err);
    return NextResponse.json(
      { error: "Failed to fetch milestones" },
      { status: 500 },
    );
  }
}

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
      week?: number;
      shipped?: string;
      learned?: string;
      next?: string;
      evidenceLinks?: string[];
    };

    const { week, shipped, learned, next, evidenceLinks } = body;

    if (!week || !shipped || !learned || !next) {
      return NextResponse.json(
        { error: "week, shipped, learned, and next are required" },
        { status: 400 },
      );
    }

    // String length limits
    const MAX_FIELD_LENGTH = 5000;
    if (
      shipped.length > MAX_FIELD_LENGTH ||
      learned.length > MAX_FIELD_LENGTH ||
      next.length > MAX_FIELD_LENGTH
    ) {
      return NextResponse.json(
        { error: "Fields cannot exceed 5000 characters" },
        { status: 400 },
      );
    }

    // Evidence links validation — only allow http/https URLs
    const MAX_EVIDENCE_LINKS = 10;
    const sanitizedLinks: string[] = [];
    if (evidenceLinks && Array.isArray(evidenceLinks)) {
      for (const link of evidenceLinks.slice(0, MAX_EVIDENCE_LINKS)) {
        if (typeof link !== "string") {
          continue;
        }
        try {
          const url = new URL(link);
          if (url.protocol === "http:" || url.protocol === "https:") {
            sanitizedLinks.push(url.href);
          }
        } catch {
          // Skip invalid URLs
        }
      }
    }

    if (week < 1 || week > 5) {
      return NextResponse.json(
        { error: "week must be between 1 and 5" },
        { status: 400 },
      );
    }

    // Solo builders can submit milestones for any week; cohort builders must follow sequence
    if (builder.mode === "cohort" && builder.currentWeek !== undefined) {
      if (week !== builder.currentWeek) {
        return NextResponse.json(
          { error: "Can only submit milestone for your current week" },
          { status: 400 },
        );
      }
    }

    const docId = `${decoded.uid}_week${week}`;
    let newWeek: Week = week as Week;
    let completed = false;

    await adminDb.runTransaction(async (tx) => {
      const builderRef = adminDb.collection("builders").doc(decoded.uid);
      const milestoneRef = adminDb.collection("submissions").doc(docId);

      const builderSnap = await tx.get(builderRef);
      const currentBuilder = builderSnap.data() as
        | { currentWeek?: Week; mode?: string }
        | undefined;
      if (!currentBuilder) {
        throw new Error("Week mismatch — builder may have already advanced");
      }
      if (
        currentBuilder.mode === "cohort" &&
        currentBuilder.currentWeek !== week
      ) {
        throw new Error("Week mismatch — builder may have already advanced");
      }

      tx.set(
        milestoneRef,
        {
          builderId: decoded.uid,
          ...(builder.podId ? { podId: builder.podId } : {}),
          week,
          shipped,
          learned,
          next,
          evidenceLinks: sanitizedLinks,
          comments: [],
          submittedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );

      const txWeek = currentBuilder.currentWeek ?? (week as Week);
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

    return NextResponse.json(
      {
        milestone: {
          id: docId,
          builderId: decoded.uid,
          ...(builder.podId ? { podId: builder.podId } : {}),
          week,
          shipped,
          learned,
          next,
          evidenceLinks: sanitizedLinks,
          comments: [],
          submittedAt: new Date().toISOString(),
        },
        currentWeek: newWeek,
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
    console.error("Error submitting milestone:", err);
    return NextResponse.json(
      { error: "Failed to submit milestone. Please try again." },
      { status: 500 },
    );
  }
}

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
      week?: number;
      shipped?: string;
      learned?: string;
      next?: string;
      evidenceLinks?: string[];
    };

    const { week, shipped, learned, next, evidenceLinks } = body;

    if (!week || !shipped || !learned || !next) {
      return NextResponse.json(
        { error: "week, shipped, learned, and next are required" },
        { status: 400 },
      );
    }

    const MAX_FIELD_LENGTH = 5000;
    if (
      shipped.length > MAX_FIELD_LENGTH ||
      learned.length > MAX_FIELD_LENGTH ||
      next.length > MAX_FIELD_LENGTH
    ) {
      return NextResponse.json(
        { error: "Fields cannot exceed 5000 characters" },
        { status: 400 },
      );
    }

    const MAX_EVIDENCE_LINKS = 10;
    const sanitizedLinks: string[] = [];
    if (evidenceLinks && Array.isArray(evidenceLinks)) {
      for (const link of evidenceLinks.slice(0, MAX_EVIDENCE_LINKS)) {
        if (typeof link !== "string") {
          continue;
        }
        try {
          const url = new URL(link);
          if (url.protocol === "http:" || url.protocol === "https:") {
            sanitizedLinks.push(url.href);
          }
        } catch {
          // Skip invalid URLs
        }
      }
    }

    if (week < 1 || week > 5) {
      return NextResponse.json(
        { error: "week must be between 1 and 5" },
        { status: 400 },
      );
    }

    const docId = `${decoded.uid}_week${week}`;

    const updated = await adminDb.runTransaction(async (tx) => {
      const milestoneRef = adminDb.collection("submissions").doc(docId);
      const milestoneSnap = await tx.get(milestoneRef);

      if (!milestoneSnap.exists) {
        throw new Error("Milestone not found");
      }

      const existing = milestoneSnap.data() as { builderId?: string };
      if (existing.builderId !== decoded.uid) {
        throw new Error("Not authorized to edit this milestone");
      }

      const updates = {
        shipped,
        learned,
        next,
        evidenceLinks: sanitizedLinks,
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.update(milestoneRef, updates);

      return {
        id: docId,
        ...milestoneSnap.data(),
        ...updates,
        updatedAt: new Date().toISOString(),
      };
    });

    return NextResponse.json({ milestone: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "Milestone not found") {
      return NextResponse.json(
        { error: "Milestone not found" },
        { status: 404 },
      );
    }
    if (err instanceof Error && err.message.includes("Not authorized")) {
      return NextResponse.json(
        { error: "Not authorized to edit this milestone" },
        { status: 403 },
      );
    }
    console.error("Error updating milestone:", err);
    return NextResponse.json(
      { error: "Failed to update milestone. Please try again." },
      { status: 500 },
    );
  }
}
