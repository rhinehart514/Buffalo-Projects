import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder, getPodMilestones } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import type { Milestone } from "@/types/accelerator";

interface FirestoreTimestamp {
  toDate: () => Date;
}

function toISOString(val: unknown): string {
  if (!val) {
    return new Date(0).toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "object" && val !== null && "toDate" in val) {
    return (val as FirestoreTimestamp).toDate().toISOString();
  }
  if (typeof val === "string") {
    return val;
  }
  return new Date(0).toISOString();
}

export async function GET(request: Request) {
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

    if (builder.mode !== "cohort" || !builder.podId) {
      return NextResponse.json({ error: "Not in a pod" }, { status: 404 });
    }

    const podId = builder.podId;

    // Fetch from both sources in parallel:
    // 1. Legacy `submissions` collection (WeeklyMilestone, pod-linked)
    // 2. New `builders/{uid}/milestones` subcollection (Milestone, pod-linked)
    const [legacyMilestones, newMilestonesSnap] = await Promise.all([
      getPodMilestones(podId),
      adminDb
        .collectionGroup("milestones")
        .where("podId", "==", podId)
        .orderBy("createdAt", "desc")
        .limit(20)
        .get(),
    ]);

    // Normalize new milestones
    const newMilestones: Milestone[] = newMilestonesSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        builderId: data["builderId"] as string,
        projectId: (data["projectId"] as string) ?? undefined,
        shipped: (data["shipped"] as string) ?? "",
        learned: (data["learned"] as string) ?? "",
        next: (data["next"] as string) ?? "",
        evidenceLinks: (data["evidenceLinks"] as string[]) ?? [],
        comments: (data["comments"] as Milestone["comments"]) ?? [],
        cohortId: (data["cohortId"] as string) ?? undefined,
        podId: (data["podId"] as string) ?? undefined,
        week: data["week"] as Milestone["week"],
        createdAt: new Date(toISOString(data["createdAt"])),
      };
    });

    // Normalize legacy milestones into the same shape
    const normalizedLegacy: Milestone[] = legacyMilestones.map((m) => ({
      id: m.id,
      builderId: m.builderId,
      shipped: m.shipped,
      learned: m.learned,
      next: m.next,
      evidenceLinks: m.evidenceLinks ?? [],
      comments: m.comments ?? [],
      podId: m.podId,
      week: m.week,
      createdAt:
        m.submittedAt instanceof Date
          ? m.submittedAt
          : new Date(toISOString(m.submittedAt)),
    }));

    // Deduplicate by id, preferring new milestones
    const seen = new Set<string>();
    const all: Milestone[] = [];
    for (const m of [...newMilestones, ...normalizedLegacy]) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        all.push(m);
      }
    }

    // Sort by createdAt descending, take last 10
    all.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return NextResponse.json({ milestones: all.slice(0, 10) });
  } catch (err) {
    console.error("Error fetching pod milestones:", err);
    return NextResponse.json(
      { error: "Failed to fetch pod milestones" },
      { status: 500 },
    );
  }
}
