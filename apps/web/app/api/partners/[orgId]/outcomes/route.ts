import { NextResponse } from "next/server";

import { batchQueryByIds } from "@/lib/firestoreBatch";
import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { orgId } = await params;

  const decoded = await requireRole(request, "partner-university", {
    organizationId: orgId,
  });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orgSnap = await adminDb.collection("organizations").doc(orgId).get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 },
    );
  }

  const orgData = orgSnap.data() as Record<string, unknown>;
  if (orgData["type"] !== "university") {
    return NextResponse.json(
      { error: "This endpoint is only for university partners" },
      { status: 400 },
    );
  }

  const school = (orgData["school"] as string) ?? null;
  if (!school) {
    return NextResponse.json(
      { error: "Organization has no school scope configured" },
      { status: 400 },
    );
  }

  const { searchParams } = new URL(request.url);
  const cohortId = searchParams.get("cohortId");

  const cohortsSnap = cohortId
    ? await adminDb
        .collection("cohorts")
        .where("__name__", "==", cohortId)
        .get()
    : await adminDb
        .collection("cohorts")
        .where("status", "in", ["active", "completed"])
        .orderBy("startDate", "desc")
        .limit(10)
        .get();

  const byCohort: Array<{
    cohortId: string;
    name: unknown;
    startDate: string | null;
    endDate: string | null;
    participation: number;
    shipRate: number | null;
    employment90d: number | null;
  }> = [];

  let totalParticipation = 0;
  let totalShipRate = 0;
  let shipRateCount = 0;

  for (const cohortDoc of cohortsSnap.docs) {
    const cohortData = cohortDoc.data() as Record<string, unknown>;
    const builderIds = (cohortData["builderIds"] ?? []) as string[];

    let schoolBuilders = 0;
    if (builderIds.length > 0) {
      const builderDocs = await batchQueryByIds(
        adminDb.collection("builders"),
        builderIds,
        (q) => q.where("school", "==", school),
      );
      schoolBuilders = builderDocs.length;
    }

    const outcomesSnap = await adminDb
      .collection("cohorts")
      .doc(cohortDoc.id)
      .collection("outcomes")
      .doc("summary")
      .get();

    const outcomes = outcomesSnap.exists
      ? (outcomesSnap.data() as Record<string, unknown>)
      : null;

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

    const shipRate = outcomes ? (outcomes["shipRate"] as number) : null;

    byCohort.push({
      cohortId: cohortDoc.id,
      name: cohortData["name"],
      startDate: startDate?.toISOString() ?? null,
      endDate: endDate?.toISOString() ?? null,
      participation: schoolBuilders,
      shipRate,
      employment90d: outcomes
        ? ((outcomes["employmentAt90d"] as number | null) ?? null)
        : null,
    });

    totalParticipation += schoolBuilders;
    if (shipRate !== null) {
      totalShipRate += shipRate;
      shipRateCount++;
    }
  }

  return NextResponse.json({
    overall: {
      participation: totalParticipation,
      shipRate:
        shipRateCount > 0 ? Math.round(totalShipRate / shipRateCount) : null,
      demoDayAttendance: null,
      employmentAt30d: null,
      employmentAt90d: null,
    },
    byCohort,
    trends: {
      participation: [],
      shipRate: [],
      employment90d: [],
    },
  });
}
