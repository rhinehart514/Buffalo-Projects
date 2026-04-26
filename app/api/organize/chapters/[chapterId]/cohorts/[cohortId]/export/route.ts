import { NextResponse } from "next/server";

import { batchGetByIds } from "@/lib/firestoreBatch";
import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "json";

  if (!["json", "csv"].includes(format)) {
    return NextResponse.json(
      { error: "Supported formats: json, csv (pdf coming soon)" },
      { status: 400 },
    );
  }

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;
  if (cohortData["chapterId"] !== chapterId) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const builderIds = (cohortData["builderIds"] ?? []) as string[];

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  const chapterData = chapterSnap.data() as Record<string, unknown>;

  const outcomesSnap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("outcomes")
    .doc("summary")
    .get();
  const outcomes = outcomesSnap.exists ? outcomesSnap.data() : null;

  let builders: Array<{
    uid: string;
    handle: string | null;
    name: string | null;
    email: string | null;
    track: string;
    milestoneCount: number;
    vouchCount: number;
  }> = [];

  if (builderIds.length > 0) {
    const builderDocs = await batchGetByIds(
      adminDb.collection("builders"),
      builderIds,
    );

    builders = await Promise.all(
      builderDocs.map(async (doc) => {
        const data = doc.data() as Record<string, unknown>;

        const milestonesSnap = await adminDb
          .collection("builders")
          .doc(doc.id)
          .collection("milestones")
          .where("publishedAt", "!=", null)
          .get();

        const vouchesSnap = await adminDb
          .collection("vouches")
          .where("builderId", "==", doc.id)
          .where("completedAt", "!=", null)
          .get();

        return {
          uid: doc.id,
          handle: (data["handle"] as string) ?? null,
          name: (data["name"] as string) ?? null,
          email: (data["email"] as string) ?? null,
          track: (data["track"] as string) ?? "builder",
          milestoneCount: milestonesSnap.size,
          vouchCount: vouchesSnap.size,
        };
      }),
    );
  }

  const startDateField = cohortData["startDate"] as
    | { toDate?: () => Date }
    | Date
    | undefined;
  const endDateField = cohortData["endDate"] as
    | { toDate?: () => Date }
    | Date
    | undefined;

  const startDate =
    startDateField instanceof Date
      ? startDateField
      : (startDateField?.toDate?.() ?? null);
  const endDate =
    endDateField instanceof Date
      ? endDateField
      : (endDateField?.toDate?.() ?? null);

  const exportData = {
    cohort: {
      id: cohortId,
      name: cohortData["name"],
      slug: cohortData["slug"],
      status: cohortData["status"],
      startDate: startDate?.toISOString() ?? null,
      endDate: endDate?.toISOString() ?? null,
      weeks: cohortData["weeks"],
      tracks: cohortData["tracks"],
    },
    chapter: {
      id: chapterId,
      name: chapterData?.["name"] ?? null,
      city: chapterData?.["city"] ?? null,
    },
    outcomes: outcomes
      ? {
          shipRate: (outcomes as Record<string, unknown>)["shipRate"] as number,
          totalBuilders: (outcomes as Record<string, unknown>)[
            "totalBuilders"
          ] as number,
          buildersWithMilestones: (outcomes as Record<string, unknown>)[
            "buildersWithMilestones"
          ] as number,
          demoDayAttendance:
            ((outcomes as Record<string, unknown>)["demoDayAttendance"] as
              | number
              | null) ?? null,
          employerAttendance:
            ((outcomes as Record<string, unknown>)["employerAttendance"] as
              | number
              | null) ?? null,
        }
      : null,
    builders,
    exportedAt: new Date().toISOString(),
    exportedBy: decoded.uid,
  };

  if (format === "csv") {
    const headers = [
      "uid",
      "handle",
      "name",
      "email",
      "track",
      "milestoneCount",
      "vouchCount",
    ];
    const rows = builders.map((b) =>
      [
        b.uid,
        b.handle ?? "",
        b.name ?? "",
        b.email ?? "",
        b.track,
        b.milestoneCount.toString(),
        b.vouchCount.toString(),
      ].join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${String(cohortData["slug"])}-export.csv"`,
      },
    });
  }

  return NextResponse.json(exportData);
}
