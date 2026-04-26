import { NextResponse } from "next/server";

import { batchQueryByIds } from "@/lib/firestoreBatch";
import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { orgId } = await params;

  const orgSnap = await adminDb.collection("organizations").doc(orgId).get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 },
    );
  }

  const orgData = orgSnap.data() as Record<string, unknown>;
  const orgType = orgData["type"] as string;

  if (orgType === "university") {
    const decoded = await requireRole(request, "partner-university", {
      organizationId: orgId,
    });
    if (!decoded) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return getUniversityDashboard(orgId, orgData);
  }

  if (orgType === "employer") {
    const decoded = await requireRole(request, "partner-employer", {
      organizationId: orgId,
    });
    if (!decoded) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return getEmployerDashboard(orgId, orgData);
  }

  return NextResponse.json(
    { error: "Organization type not supported for partner dashboard" },
    { status: 400 },
  );
}

async function getUniversityDashboard(
  orgId: string,
  orgData: Record<string, unknown>,
) {
  const school = (orgData["school"] as string) ?? null;

  const activeCohortsSnap = await adminDb
    .collection("cohorts")
    .where("status", "==", "active")
    .get();

  let enrolledStudents = 0;
  const cohorts: Array<{
    id: string;
    name: unknown;
    status: unknown;
    startDate: string | null;
    endDate: string | null;
    builderCount: number;
  }> = [];

  for (const cohortDoc of activeCohortsSnap.docs) {
    const cohortData = cohortDoc.data() as Record<string, unknown>;
    const builderIds = (cohortData["builderIds"] ?? []) as string[];

    if (school && builderIds.length > 0) {
      const builderDocs = await batchQueryByIds(
        adminDb.collection("builders"),
        builderIds,
        (q) => q.where("school", "==", school),
      );

      enrolledStudents += builderDocs.length;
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

    cohorts.push({
      id: cohortDoc.id,
      name: cohortData["name"],
      status: cohortData["status"],
      startDate: startDate?.toISOString() ?? null,
      endDate: endDate?.toISOString() ?? null,
      builderCount: builderIds.length,
    });
  }

  return NextResponse.json({
    org: {
      id: orgId,
      name: orgData["name"],
      type: orgData["type"],
      logoUrl: orgData["logoUrl"] ?? null,
    },
    scope: { school },
    headline: {
      activeCohorts: activeCohortsSnap.size,
      enrolledStudents,
      lastCohortShipRate: null,
      lastCohortEmploymentAt90d: null,
    },
    cohorts,
  });
}

async function getEmployerDashboard(
  orgId: string,
  orgData: Record<string, unknown>,
) {
  const availableCandidatesSnap = await adminDb
    .collection("builders")
    .where("privacy", "==", "public")
    .where("openTo", "array-contains", "hiring")
    .limit(1000)
    .get();

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  const newThisWeekSnap = await adminDb
    .collection("builders")
    .where("privacy", "==", "public")
    .where("openTo", "array-contains", "hiring")
    .where("createdAt", ">=", oneWeekAgo)
    .limit(100)
    .get();

  const savedSearchesSnap = await adminDb
    .collection("organizations")
    .doc(orgId)
    .collection("savedSearches")
    .get();

  const introsSnap = await adminDb
    .collection("employerMatches")
    .where("employerOrgId", "==", orgId)
    .where("status", "in", ["proposed", "sent", "responded"])
    .get();

  const hiresToDateSnap = await adminDb
    .collection("employerMatches")
    .where("employerOrgId", "==", orgId)
    .where("status", "==", "hired")
    .get();

  const upcomingDemoDaysSnap = await adminDb
    .collection("cohorts")
    .where("status", "in", ["active", "upcoming"])
    .get();

  const upcomingDemoDays: Array<{
    cohortId: string;
    date: string | null;
    venue: string | null;
    rsvp: string | null;
  }> = [];

  for (const cohortDoc of upcomingDemoDaysSnap.docs) {
    const demoDaySnap = await adminDb
      .collection("cohorts")
      .doc(cohortDoc.id)
      .collection("demoDay")
      .doc("config")
      .get();

    if (demoDaySnap.exists) {
      const demoDayData = demoDaySnap.data() as Record<string, unknown>;
      const scheduledAtField = demoDayData["scheduledAt"] as
        | { toDate?: () => Date }
        | Date
        | undefined;
      const scheduledAt =
        scheduledAtField instanceof Date
          ? scheduledAtField
          : (scheduledAtField?.toDate?.() ?? null);

      const employerInvites = (demoDayData["employerInvites"] ?? []) as Array<{
        orgId?: string;
        rsvp?: string;
      }>;
      const myInvite = employerInvites.find((i) => i.orgId === orgId);

      upcomingDemoDays.push({
        cohortId: cohortDoc.id,
        date: scheduledAt?.toISOString() ?? null,
        venue: (demoDayData["venue"] as string) ?? null,
        rsvp: myInvite?.rsvp ?? null,
      });
    }
  }

  return NextResponse.json({
    org: {
      id: orgId,
      name: orgData["name"],
      type: orgData["type"],
      logoUrl: orgData["logoUrl"] ?? null,
    },
    headline: {
      availableCandidates: availableCandidatesSnap.size,
      newThisWeek: newThisWeekSnap.size,
      savedSearches: savedSearchesSnap.size,
      introsInFlight: introsSnap.size,
      hiresToDate: hiresToDateSnap.size,
    },
    upcomingDemoDays,
  });
}
